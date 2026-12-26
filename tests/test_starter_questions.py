import unittest
from types import SimpleNamespace

from app.services.rag_service import RetrievalService
from app.services.starter_questions import StarterConcept as C, starter_questions


class StarterQuestionTests(unittest.TestCase):
    def test_one_of_each_kind_without_repeating_a_concept(self):
        self.assertEqual(starter_questions([
            C("Learning Path", "Learning Path", 9), C("HTTP", "HTTP", 5), C("TLS", "TLS", 3, ("HTTP",)),
            C("HTTPS", "HTTPS", 4, ("TLS",)), C("Status Codes", "Status Codes", 2), C("Secure", "Cookies", 1),
        ]), ["What are Status Codes?", "What should I learn before HTTPS?", "How are HTTP and TLS related?"])

    def test_definitions_fill_a_graph_without_prerequisites(self):
        self.assertEqual(starter_questions([C("Osmosis", "", 1), C("Diffusion", "", 3), C("Physics"), C("Glass")]),
                         ["What is Diffusion?", "What is Osmosis?", "What is Glass?"])

    def test_contradictory_unknown_and_self_prerequisites_are_ignored(self):
        self.assertEqual(starter_questions([C("A1", "", 1, ("B1", "A1", "Gone")), C("B1", "", 1, ("A1",))]),
                         ["What is A1?", "What is B1?"])

    def test_unusable_names_are_never_suggested(self):
        self.assertEqual(starter_questions([C(""), C("7"), C("Why?"), C("Overview"), C("x" * 61),
                                            C("one two three four five six seven")]), [])

    def test_duplicate_names_use_the_best_connected(self):
        self.assertEqual(starter_questions([C("Routing", "", 0), C("routing", "", 4)]), ["What is routing?"])


class StarterReadTests(unittest.IsolatedAsyncioTestCase):
    async def test_read_is_scoped_and_cached_per_graph(self):
        calls = []

        class Session:
            async def __aenter__(self): return self
            async def __aexit__(self, *exc): return False
            async def run(self, cypher, **parameters):
                calls.append(parameters)

                async def rows():
                    yield {"name": "Routing", "heading": "Routing", "links": 1, "prerequisites": []}
                return rows()

        service = RetrievalService(graph_driver=SimpleNamespace(session=Session), vector_client=SimpleNamespace())
        document = SimpleNamespace(upload_id="u", task_id="t", graph_node_count=1, graph_edge_count=0, updated_at=1)
        context = SimpleNamespace(graph_course_ids=["c"], document_ids=["u"], documents=[document])
        for _ in range(2):
            self.assertEqual(await service.starter_questions(context), ["What is Routing?"])
        self.assertEqual(calls, [{"course_ids": ["c"], "document_ids": ["u"]}])
        document.task_id = "t2"
        await service.starter_questions(context)
        self.assertEqual(len(calls), 2)


if __name__ == "__main__":
    unittest.main()
