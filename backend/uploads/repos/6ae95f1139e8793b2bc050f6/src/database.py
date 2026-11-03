"""Mock database storage layer for synthetic repository."""
import threading

class DatabaseConnection:
    _instance = None
    _lock = threading.Lock()

    def __init__(self):
        self._tables = {
            "accounts": {
                "cust_101": {"customer_id": "cust_101", "name": "Alice Corp", "balance_cents": 50000},
                "cust_102": {"customer_id": "cust_102", "name": "Bob LLC", "balance_cents": 1200},
                "cust_103": {"customer_id": "cust_103", "name": "Charlie Inc", "balance_cents": 0}
            },
            "transactions": {}
        }

    @classmethod
    def get_connection(cls):
        with cls._lock:
            if cls._instance is None:
                cls._instance = cls()
            return cls._instance

    def find_one(self, table: str, query: dict):
        if table not in self._tables:
            return None
        for record in self._tables[table].values():
            if all(record.get(k) == v for k, v in query.items()):
                return dict(record)
        return None

    def insert(self, table: str, record: dict):
        if table not in self._tables:
            self._tables[table] = {}
        primary_key = record.get("transaction_id") or record.get("customer_id") or str(len(self._tables[table]))
        self._tables[table][primary_key] = record
        return record

    def update_one(self, table: str, query: dict, updates: dict):
        if table not in self._tables:
            return False
        for key, record in self._tables[table].items():
            if all(record.get(k) == v for k, v in query.items()):
                record.update(updates)
                return True
        return False
