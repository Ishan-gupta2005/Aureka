# SurfaceIQ: running the prototype and a live demo

## 1. Synthetic demo (what the deck and video show)

Run each command in its own terminal from `D:\Aureka`.

```powershell
python -m uvicorn --app-dir D:/Aureka surfaceiq.server:app --port 8090
```

```powershell
npm --prefix D:/Aureka/frontend run dev
```

Open http://localhost:3100 and click **Open Console**, then **Enter demo console**.

The target is fictional: Nimbus Small Finance Bank at `nimbussfb.example`. To regenerate the data:

```powershell
python D:/Aureka/tools/make_demo_data.py; python -m surfaceiq.pipeline; python D:/Aureka/tools/make_engine_replay.py
```

Then copy `data/result.json` to `frontend/public/demo-result.json`.

The **Engine & Scans** console replays our engine modules over the synthetic observations. Say so if you're asked: it is a replay, not a live network scan.

## 2. Live demo: the engine on a real, authorised domain

**Only scan a domain your team owns, or one you have written permission to test.** Never scan AU Bank assets without the bank's written authorisation. Cheap options:

- a ~₹100 domain you register with a few sub-domains (e.g. `www`, `uat`, `api`) on free hosting, or
- a deliberately exposed lab you own.

### One-time setup (WSL Ubuntu)

The engine is already installed in `~/siq-venv`. On its first real scan, BBOT installs system packages with `sudo`, so run it yourself once in a WSL terminal:

```bash
source ~/siq-venv/bin/activate
cd /mnt/d/Aureka
surfaceiq --help                      # shows the SurfaceIQ banner
surfaceiq -t <your-domain> -p surfaceiq --current-preset   # check the preset
```

If `pip` or DNS fails inside WSL, the WSL DNS proxy was down earlier in this build. A public resolver was written to `/etc/resolv.conf` and the original saved as `/etc/resolv.conf.siq-backup`. `wsl --shutdown` restores the default.

### Run the scan

```bash
surfaceiq -t <your-domain> -p surfaceiq -om surfaceiq,json -y \
  -c modules.surfaceiq.api_url=http://<windows-host-ip>:8090
```

- `-p surfaceiq` keeps only `safe` modules and excludes `invasive`, `loud` and `portscan` modules.
- When the scan finishes, the `surfaceiq` output module writes `surfaceiq.ndjson` in the scan folder (`~/.bbot/scans/<name>/`). It then POSTs the events themselves to `/api/ingest?target=<your-domain>`.
- The platform runs the full analysis (attribution, environments, CVE applicability, supply chain, risk, graph). It diffs the scan against that domain's previous scan and switches the console to it. The sidebar shows **Live scan · <domain>**, and **Engine & Scans → Data source** switches between the live scan and the demo bank.
- If `AUTHORISED_TARGETS` is set, scans of any other domain are refused with 403 and nothing is stored.
- Results live in `data/live/<domain>/`. To give a domain its CMDB and API catalogue, add `data/live/<domain>/org.json` in the same shape as `data/demo/org.json`. Without it, shadow-asset status is shown as unknown rather than guessed.

**Reaching the API from WSL.** With WSL's default NAT networking, an API started on Windows at `127.0.0.1` is not reachable from WSL. Pick one:

- Use WSL mirrored networking (Windows 11: add `networkingMode=mirrored` under `[wsl2]` in `%UserProfile%\.wslconfig`, then `wsl --shutdown`). Then use `api_url=http://127.0.0.1:8090`.
- Or skip `api_url` and post the finished scan by hand from WSL to an address that reaches the API:

```bash
curl -X POST "http://<api-host>:8090/api/ingest?target=<your-domain>" \
  -H "Content-Type: application/x-ndjson" --data-binary @$HOME/.bbot/scans/<name>/surfaceiq.ndjson
```

**Rehearse without scanning anything.** `tests/fixtures/siqlab_scan.ndjson` and `siqlab_scan_2.ndjson` are two scans of the fictional `siqlab.example`. They were built with BBOT's own event classes (`tools/make_bbot_fixture.py`), so they have the engine's exact output format. Post the first, then the second, to see a live scan and its change diff in the console. `python -m pytest tests/test_ingest.py` checks the same path.

### Passive discovery from the console

Start the API with the domain on the allow-list:

```powershell
$env:AUTHORISED_TARGETS = "<your-domain>"; python -m uvicorn --app-dir D:/Aureka surfaceiq.server:app --port 8090
```

In **Engine & Scans → Authorised scope**, type the domain and click **Discover**. Any domain not on the list gets HTTP 403. That refusal is a good moment to show in the video.

## 3. Licence

The engine is a fork of BBOT (Black Lantern Security), licensed AGPL-3.0. If the fork is published or offered as a service, its source, including our `siq_*` modules, must stay available under AGPL-3.0. The CLI banner credits BBOT.
