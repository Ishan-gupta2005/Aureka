"""
Curated CVE knowledge base for the prototype.

Each entry: which normalised product it affects, the affected version ranges, and the
*preconditions* that must also hold for the CVE to really apply. Preconditions are what
the applicability engine checks against observed evidence (this is how false positives are cut).

CVSS / EPSS / CISA-KEV values are NOT hard-coded here: they are pulled from NVD, FIRST EPSS and
the CISA KEV feed by `tools/refresh_intel.py` into `data/intel_cache.json`.

Version ranges: list of (min_inclusive, max_inclusive) strings. None = unbounded.
"""

CVE_KB = [
    {
        "cve": "CVE-2021-41773",
        "product": "apache:http_server",
        "ranges": [("2.4.49", "2.4.49")],
        "title": "Apache HTTP Server path traversal / RCE",
        "preconditions": [
            {"id": "default_dir_config", "desc": "Files outside docroot not protected by 'Require all denied'", "observable": False},
        ],
    },
    {
        "cve": "CVE-2021-42013",
        "product": "apache:http_server",
        "ranges": [("2.4.49", "2.4.50")],
        "title": "Apache HTTP Server path traversal / RCE (incomplete fix of CVE-2021-41773)",
        "preconditions": [
            {"id": "default_dir_config", "desc": "Files outside docroot not protected by 'Require all denied'", "observable": False},
        ],
    },
    {
        "cve": "CVE-2020-1938",
        "product": "apache:tomcat",
        "ranges": [("9.0.0", "9.0.30"), ("8.5.0", "8.5.50"), ("7.0.0", "7.0.99")],
        "title": "Apache Tomcat AJP 'Ghostcat' file read/inclusion",
        "preconditions": [
            {"id": "port_8009_open", "desc": "AJP connector (TCP 8009) reachable from the internet", "observable": True},
        ],
    },
    {
        "cve": "CVE-2021-43798",
        "product": "grafana:grafana",
        "ranges": [("8.0.0", "8.3.0")],
        "title": "Grafana plugin path traversal (arbitrary file read)",
        "preconditions": [],
    },
    {
        "cve": "CVE-2024-23897",
        "product": "jenkins:jenkins",
        "ranges": [(None, "2.441")],
        "title": "Jenkins CLI arbitrary file read",
        "preconditions": [],
    },
    {
        "cve": "CVE-2020-11022",
        "product": "jquery:jquery",
        "ranges": [("1.2.0", "3.4.99")],
        "title": "jQuery htmlPrefilter XSS",
        "preconditions": [
            {"id": "untrusted_html_sink", "desc": "Application passes untrusted HTML to jQuery DOM methods", "observable": False, "prior": 0.5},
        ],
    },
    {
        "cve": "CVE-2020-11023",
        "product": "jquery:jquery",
        "ranges": [("1.0.3", "3.4.99")],
        "title": "jQuery <option> element XSS",
        "preconditions": [
            {"id": "untrusted_html_sink", "desc": "Application passes untrusted HTML containing <option> to jQuery DOM methods", "observable": False, "prior": 0.5},
        ],
    },
    {
        "cve": "CVE-2018-13379",
        "product": "fortinet:fortios",
        "ranges": [("6.0.0", "6.0.4"), ("5.6.3", "5.6.7"), ("5.4.6", "5.4.12")],
        "title": "FortiOS SSL-VPN path traversal (credential disclosure)",
        "preconditions": [
            {"id": "ssl_vpn_portal", "desc": "SSL-VPN web portal exposed", "observable": True},
        ],
    },
    {
        "cve": "CVE-2022-22965",
        "product": "vmware:spring_framework",
        "ranges": [("5.3.0", "5.3.17"), ("5.2.0", "5.2.19")],
        "title": "Spring4Shell data-binding RCE",
        "preconditions": [
            {"id": "war_on_tomcat", "desc": "Deployed as a WAR on Apache Tomcat (not executable JAR)", "observable": False, "prior": 0.6},
            {"id": "jdk9_plus", "desc": "Running on JDK 9+", "observable": False},
        ],
    },
    {
        "cve": "CVE-2021-23017",
        "product": "f5:nginx",
        "ranges": [("0.6.18", "1.20.0")],
        "title": "nginx resolver off-by-one",
        "preconditions": [
            {"id": "resolver_directive", "desc": "'resolver' directive configured and attacker can spoof DNS responses", "observable": False, "prior": 0.25},
        ],
    },
    {
        "cve": "CVE-2024-6387",
        "product": "openbsd:openssh",
        "ranges": [("8.5", "9.7.99")],
        "title": "OpenSSH 'regreSSHion' signal-handler race (RCE)",
        "preconditions": [
            {"id": "glibc_linux", "desc": "glibc-based Linux", "observable": True},
        ],
        # Distro backports: package version at which the vendor shipped a fix.
        "distro_fixed": {"ubuntu-22.04": "1:8.9p1-3ubuntu0.10"},
    },
    {
        "cve": "CVE-2021-44228",
        "product": "apache:log4j",
        "ranges": [("2.0.0", "2.14.1")],
        "title": "Log4Shell JNDI lookup RCE",
        "preconditions": [
            {"id": "log4j_present", "desc": "Log4j 2 actually on the classpath and logging attacker input", "observable": False},
        ],
        # Naive scanners map this to *every* Java stack. We keep it only as an inferred candidate.
        "inferred_from": ["java"],
    },
    {
        "cve": "CVE-2022-1388",
        "product": "f5:big-ip",
        "ranges": [(None, None)],
        "title": "F5 BIG-IP iControl REST authentication bypass",
        "preconditions": [
            {"id": "mgmt_interface_exposed", "desc": "BIG-IP management / iControl REST interface reachable", "observable": True},
        ],
    },
]

# End-of-life products (not CVEs but high-value findings for an RBI-regulated bank)
EOL_KB = {
    "microsoft:iis": {"7.5": "IIS 7.5 ships with Windows Server 2008 R2 — extended support ended 14 Jan 2020"},
    "microsoft:asp.net": {"2.0": "ASP.NET 2.0-era runtime on an unsupported OS"},
}
