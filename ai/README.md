# ai/: SurfaceIQ AI services

Separate AI/ML services that the core pipeline calls. **Read [docs/CONTRACTS.md](../docs/CONTRACTS.md) first:** it defines each service's input, output and rules.

```bash
python -m venv .venv && .venv\Scripts\activate   # macOS/Linux: source .venv/bin/activate
pip install -r ai/requirements.txt
# optional: local LLM
#   install Ollama from https://ollama.com, then:
ollama pull qwen2.5:3b
python tools/make_ai_fixtures.py                  # (re)build the sample inputs
python -m pytest ai/tests
```

Work on a branch (`ai/<service>`), and open a pull request into `main`. Keep changes inside `ai/` unless agreed otherwise.
