import unittest
from pipeline import Index, Source

class PipelineTests(unittest.TestCase):
    def setUp(self):
        self.idx = Index()
        self.idx.ingest(Source('tenant-a', 'doc1', 'wallet transfer simulated transfer', ('customer',)))
        self.idx.ingest(Source('tenant-b', 'doc2', 'wallet secret', ('customer',)))
        self.idx.ingest(Source('tenant-a', 'doc3', 'wallet restricted', ('analyst',)))
    def test_isolates_tenant_and_role(self):
        self.assertEqual([x.source_id for x in self.idx.search('tenant-a', 'customer', 'wallet')], ['doc1'])
        self.assertEqual([x.source_id for x in self.idx.search('tenant-b', 'customer', 'wallet')], ['doc2'])
    def test_reingestion_replaces_and_is_idempotent(self):
        src = Source('tenant-a', 'doc1', 'new transfer content', ('customer',))
        self.idx.ingest(src)
        version = self.idx.search('tenant-a', 'customer', 'new')[0].version
        self.idx.ingest(src)
        self.assertEqual(len(self.idx.search('tenant-a', 'customer', 'new')), 1)
        self.assertEqual(self.idx.search('tenant-a', 'customer', 'new')[0].version, version)
        self.assertEqual(self.idx.search('tenant-a', 'customer', 'wallet'), [])
    def test_delete_and_revoke(self):
        self.idx.delete('tenant-a', 'doc1')
        self.assertEqual(self.idx.search('tenant-a', 'customer', 'wallet'), [])
        self.idx.ingest(Source('tenant-a','doc3','wallet restricted',('auditor',)))
        self.assertEqual(self.idx.search('tenant-a','analyst','wallet'), [])
    def test_reject_bad_inputs(self):
        for s in (Source('a','b',' ',('customer',)), Source('a','b','good',())):
            with self.assertRaises(ValueError): self.idx.ingest(s)
        with self.assertRaises(ValueError): self.idx.search('a','customer','q',0)
        with self.assertRaises(ValueError): self.idx.ingest(Source('a','b','text',('a',)), size=10, overlap=10)
    def test_chunking(self):
        idx=Index()
        self.assertEqual(idx.ingest(Source('a','b','one two three four five',('r',)),size=3,overlap=1),2)
        self.assertEqual(idx.search('a','r','three')[0].text,'one two three')
