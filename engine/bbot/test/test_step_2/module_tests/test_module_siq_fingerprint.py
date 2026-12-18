from .base import ModuleTestBase
from bbot.test.worker import HTTPSERVER_URL


class TestSiqFingerprint(ModuleTestBase):
    """Versions come from headers *and* the body (BBOT 3 keeps the body off event.data)."""
    targets = [HTTPSERVER_URL]
    modules_overrides = ["http", "siq_fingerprint"]

    async def setup_after_prep(self, module_test):
        module_test.set_expect_requests(
            expect_args={"uri": "/"},
            respond_args={"response_data": '<html><script src="/js/jquery-1.12.4.min.js"></script></html>',
                          "headers": {"X-Powered-By": "Servlet/4.0 JSP/2.3 (Apache Tomcat/9.0.30 Java/1.8.0_241)"}})

    def check(self, module_test, events):
        techs = {e.data["technology"] for e in events if e.type == "TECHNOLOGY" and str(e.module) == "siq_fingerprint"}
        assert "tomcat 9.0.30" in techs, f"Tomcat from X-Powered-By, got {techs}"
        assert "jquery 1.12.4" in techs, f"jQuery from the page body, got {techs}"
