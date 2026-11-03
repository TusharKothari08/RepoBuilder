"""Payment processing service for RepoPilot synthetic repository."""
import uuid
import time
from .database import DatabaseConnection
from .errors import PaymentGatewayTimeoutError, InsufficientFundsError, InvalidCurrencyError

SUPPORTED_CURRENCIES = ["USD", "EUR", "GBP", "CAD", "INR"]

class PaymentProcessor:
    def __init__(self, db: DatabaseConnection, gateway_timeout_sec: float = 5.0):
        self.db = db
        self.gateway_timeout_sec = gateway_timeout_sec

    def process_charge(self, customer_id: str, amount_cents: int, currency: str) -> dict:
        """
        Processes a credit charge against customer account.
        Raises PaymentGatewayTimeoutError if gateway takes longer than timeout limit.
        """
        if currency.upper() not in SUPPORTED_CURRENCIES:
            raise InvalidCurrencyError(f"Currency {currency} is not supported. Supported: {SUPPORTED_CURRENCIES}")

        if amount_cents <= 0:
            raise ValueError(f"Charge amount must be positive, got {amount_cents}")

        # Check account balance in database
        account = self.db.find_one("accounts", {"customer_id": customer_id})
        if not account:
            raise ValueError(f"Customer {customer_id} not found")

        current_balance = account.get("balance_cents", 0)
        if current_balance < amount_cents:
            raise InsufficientFundsError(
                f"Customer {customer_id} balance {current_balance} is below required {amount_cents}"
            )

        # Simulate transaction call with possible gateway timeout
        transaction_id = f"tx_{uuid.uuid4().hex[:12]}"
        created_at = time.time()

        # In case gateway simulated delay is greater than timeout limit
        if self.gateway_timeout_sec < 0.1:
            raise PaymentGatewayTimeoutError(f"Gateway timed out while charging tx {transaction_id}")

        new_balance = current_balance - amount_cents
        self.db.update_one("accounts", {"customer_id": customer_id}, {"balance_cents": new_balance})

        record = {
            "transaction_id": transaction_id,
            "customer_id": customer_id,
            "amount_cents": amount_cents,
            "currency": currency.upper(),
            "status": "SETTLED",
            "timestamp": created_at
        }
        self.db.insert("transactions", record)
        return record

    def refund_transaction(self, transaction_id: str, reason: str = "customer_request") -> dict:
        """Refund an already settled transaction."""
        tx = self.db.find_one("transactions", {"transaction_id": transaction_id})
        if not tx:
            raise ValueError(f"Transaction {transaction_id} not found")

        if tx.get("status") == "REFUNDED":
            raise ValueError(f"Transaction {transaction_id} is already refunded")

        refund_id = f"ref_{uuid.uuid4().hex[:10]}"
        self.db.update_one("transactions", {"transaction_id": transaction_id}, {"status": "REFUNDED", "refund_id": refund_id})
        
        # Credit back customer balance
        account = self.db.find_one("accounts", {"customer_id": tx["customer_id"]})
        if account:
            self.db.update_one("accounts", {"customer_id": tx["customer_id"]}, {
                "balance_cents": account.get("balance_cents", 0) + tx["amount_cents"]
            })

        return {"refund_id": refund_id, "original_transaction": transaction_id, "status": "COMPLETED"}
