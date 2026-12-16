"""
Environment classification (Task 2): Production / UAT / QA / Development / Testing / Sandbox.

A multinomial Naive Bayes text classifier (pure Python, no heavy deps) over tokens extracted from
the hostname, page title, TLS issuer, headers and page markers. Trained on a labelled seed corpus
below; in production the corpus grows from analyst-confirmed labels.

Why ML instead of regex on 'uat'/'dev': real estates use names like 'stg2', 'preprod', 'perf',
'build #482', self-signed internal CAs, Let's Encrypt on throwaway hosts, 'debug=true' markers,
Swagger UIs left open — signals that combine probabilistically.
"""
import math
import re
from collections import Counter, defaultdict

LABELS = ["Production", "UAT", "QA", "Development", "Testing", "Sandbox"]

TRAIN = [
    ("www bank savings loans home digicert hsts", "Production"),
    ("netbanking internet banking login digicert akamai", "Production"),
    ("api gateway kong bearer digicert", "Production"),
    ("loans apply online nextjs gtm digicert", "Production"),
    ("kyc video kyc cloudflare", "Production"),
    ("vpn remote login fortinet", "Production"),
    ("careers jobs darwinbox", "Production"),
    ("support helpdesk freshdesk", "Production"),
    ("status statuspage", "Production"),
    ("assets static s3 cdn", "Production"),
    ("portal customer login", "Production"),
    ("sftp partner file exchange openssh", "Production"),
    ("mail outlook office365 exchange", "Production"),
    ("grafana monitoring dashboard login", "Production"),
    ("uat user acceptance netbanking selfsigned internalca", "UAT"),
    ("uat api swagger letsencrypt", "UAT"),
    ("preprod staging stg release candidate", "UAT"),
    ("stg2 uat2 acceptance tomcat", "UAT"),
    ("qa quality jenkins build ci", "QA"),
    ("qa test automation selenium", "QA"),
    ("perf load qa regression", "QA"),
    ("dev development debug build letsencrypt", "Development"),
    ("dev local snapshot debug true", "Development"),
    ("development feature branch preview build", "Development"),
    ("test testing junit mock", "Testing"),
    ("test env temp poc demo", "Testing"),
    ("sandbox developer partner apikey trial", "Sandbox"),
    ("sandbox api developer portal", "Sandbox"),
    ("lb mgmt management bigip tmui selfsigned", "Production"),
    ("legacy old microfinance iis aspnet", "Production"),
    ("promo campaign offer diwali s3", "Production"),
    ("partner api wsdl soap neft", "Production"),
    # Position matters: an environment word in the leftmost hostname label (dev-loans, uat.api) names the
    # environment, unlike the same word in a page. tokens() emits these as host_<word>.
    ("host_dev host_development", "Development"),
    ("host_dev debug", "Development"),
    ("host_uat host_preprod host_stg host_staging", "UAT"),
    ("host_uat acceptance", "UAT"),
    ("host_qa host_perf", "QA"),
    ("host_test host_testing", "Testing"),
    ("host_sandbox host_sbx", "Sandbox"),
]

ENV_HEADERS = {"server", "x-powered-by", "via", "x-aspnet-version", "x-jenkins", "x-hudson", "www-authenticate",
               "x-generator", "x-environment", "x-env"}

# words that, as the leftmost hostname label (or a part of it), name an environment
HOST_ENV_WORDS = {"dev", "development", "uat", "preprod", "stg", "staging", "qa", "perf", "test", "testing",
                  "sandbox", "sbx"}

TOKEN_RX = re.compile(r"[a-z]+[0-9]*(?:_[a-z]+)?")


# second-level labels that sit under a ccTLD (example.co.in): part of the suffix, not of the name
_SLD = {"co", "com", "org", "net", "gov", "ac", "edu", "res", "firm", "gen", "ind", "nic"}


def host_labels(host):
    """Hostname labels without the public suffix: `hr-portal.ishan-gupta.dev` -> hr-portal, ishan-gupta.
    The TLD says nothing about the environment (a .dev domain is not a dev server)."""
    labels = host.lower().split(".")
    if len(labels) > 1:
        labels = labels[:-1]
        if len(labels) > 1 and labels[-1] in _SLD:
            labels = labels[:-1]
    return labels


def tokens(obs):
    parts = [" ".join(host_labels(obs["host"])).replace("-", " ")]
    http = obs.get("http") or {}
    tls = obs.get("tls") or {}
    parts.append(http.get("title") or "")
    # only headers that describe the software; Location, cookies, CSP etc. hold URLs whose words
    # (including the hostname's own TLD, e.g. '.dev') say nothing about the environment
    parts.extend(v for k, v in (http.get("headers") or {}).items() if k.lower() in ENV_HEADERS)
    parts.extend(http.get("body_markers") or [])
    if tls.get("self_signed"):
        parts.append("selfsigned")
    issuer = (tls.get("issuer") or "").lower()
    if "let's encrypt" in issuer:
        parts.append("letsencrypt")
    if "internal ca" in issuer:
        parts.append("internalca")
    if any("swagger" in s for s in http.get("scripts") or []):
        parts.append("swagger")
    first = host_labels(obs["host"])[0] if obs.get("host") else ""
    parts.extend(f"host_{w}" for w in re.findall(r"[a-z]+", first) if w in HOST_ENV_WORDS)
    toks = TOKEN_RX.findall(" ".join(parts).lower())
    return [t for t in toks if t not in {"nimbussfb", "example", "nimbus", "sfb", "com", "www2"}]


class NaiveBayes:
    def __init__(self, data, alpha=1.0):
        self.alpha = alpha
        self.class_counts = Counter(lbl for _, lbl in data)
        self.word_counts = defaultdict(Counter)
        for text, lbl in data:
            self.word_counts[lbl].update(TOKEN_RX.findall(text))
        self.vocab = {w for c in self.word_counts.values() for w in c}
        self.totals = {c: sum(self.word_counts[c].values()) for c in self.class_counts}

    def predict(self, toks):
        n = sum(self.class_counts.values())
        scores = {}
        for c in self.class_counts:
            s = math.log(self.class_counts[c] / n)
            for t in [x for x in toks if x in self.vocab]:  # ignore out-of-vocabulary tokens
                s += math.log((self.word_counts[c][t] + self.alpha) / (self.totals[c] + self.alpha * len(self.vocab)))
            scores[c] = s
        m = max(scores.values())
        exp = {c: math.exp(v - m) for c, v in scores.items()}
        z = sum(exp.values())
        probs = {c: exp[c] / z for c in exp}
        best = max(probs, key=probs.get)
        # explain: tokens with the highest likelihood ratio for the predicted class
        def lr(t):
            pc = (self.word_counts[best][t] + 1) / (self.totals[best] + len(self.vocab))
            po = max((self.word_counts[c][t] + 1) / (self.totals[c] + len(self.vocab)) for c in self.class_counts if c != best)
            return pc / po
        drivers = sorted({t for t in toks if t in self.vocab}, key=lr, reverse=True)[:3]
        return best, round(probs[best], 2), drivers


MODEL = NaiveBayes(TRAIN)


def classify(obs):
    label, conf, drivers = MODEL.predict(tokens(obs))
    return {"environment": label, "confidence": conf, "drivers": drivers,
            "non_prod_exposed": label != "Production"}
