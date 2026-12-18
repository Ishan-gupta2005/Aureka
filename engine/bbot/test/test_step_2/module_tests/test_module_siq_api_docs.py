import json

from .base import ModuleTestBase
from bbot.test.worker import HTTPSERVER_URL

SPEC = {"openapi": "3.0.3", "info": {"title": "Bank API", "version": "2.3.1"},
        "paths": {"/v1/rates": {}, "/v1/internal/kyc": {}}}


class TestSiqApiDocs(ModuleTestBase):
    targets = [HTTPSERVER_URL]
    modules_overrides = ["http", "siq_api_docs"]
    config_overrides = {"modules": {"siq_api_docs": {"delay": 0}}}

    async def setup_after_prep(self, module_test):
        module_test.set_expect_requests(expect_args={"uri": "/"}, respond_args={"response_data": "<html><title>Bank</title></html>"})
        module_test.set_expect_requests(expect_args={"uri": "/openapi.json"},
                                        respond_args={"response_data": json.dumps(SPEC), "headers": {"Content-Type": "application/json"}})

    def check(self, module_test, events):
        findings = [e for e in events if e.type == "FINDING" and str(e.module) == "siq_api_docs"]
        assert len(findings) == 1, "should find exactly one API document"
        assert findings[0].data["url"] == f"{HTTPSERVER_URL}/openapi.json"
        assert "Bank API v2.3.1, 2 endpoint(s)" in findings[0].data["description"]
        assert any(e.type in ("URL_UNVERIFIED", "URL", "HTTP_RESPONSE") and str(e.data).find("/openapi.json") >= 0 for e in events), \
            "the document should be handed back to the engine as a URL"


class TestSiqApiDocsNoDocs(ModuleTestBase):
    targets = [HTTPSERVER_URL]
    modules_overrides = ["http", "siq_api_docs"]
    config_overrides = {"modules": {"siq_api_docs": {"delay": 0}}}

    async def setup_after_prep(self, module_test):
        module_test.set_expect_requests(expect_args={"uri": "/"}, respond_args={"response_data": "<html>hello</html>"})
        module_test.set_expect_requests(expect_args={"uri": "/openapi.json"}, respond_args={"response_data": '{"hello": "world"}'})

    def check(self, module_test, events):
        assert not [e for e in events if e.type == "FINDING" and str(e.module) == "siq_api_docs"], "JSON that isn't OpenAPI is not a finding"
