from .base import ModuleTestBase
from bbot.test.worker import HTTPSERVER_URL


class TestSiqEnvClassifier(ModuleTestBase):
    targets = [HTTPSERVER_URL]
    modules_overrides = ["http", "siq_env_classifier"]

    async def setup_after_prep(self, module_test):
        module_test.set_expect_requests(
            expect_args={"uri": "/"},
            respond_args={"response_data": "<html><title>UAT - Internet Banking (user acceptance)</title></html>",
                          "headers": {"X-Powered-By": "Apache Tomcat/9.0.30"}})

    def check(self, module_test, events):
        f = [e for e in events if e.type == "FINDING" and str(e.module) == "siq_env_classifier"]
        assert f and f[0].data["name"] == "UAT environment exposed", f"expected a UAT finding, got {[x.data for x in f]}"
