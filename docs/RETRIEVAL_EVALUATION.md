# RepoPilot AI — Retrieval Quality & Evaluation Methodology

RepoPilot AI includes a formal evaluation benchmark suite to measure the effectiveness of its code chunking and hybrid retrieval pipeline.

---

## 1. Metrics & Mathematical Definitions

### 1.1 Recall @ K (Hit Rate)
Measures whether the target file containing the ground-truth implementation is present within the top $K$ retrieved chunks:
$$\text{Recall}@K = \frac{\sum_{i=1}^N \mathbb{I}(\text{TargetFile} \in \text{TopK}_i)}{N}$$
Where:
- $N$ is the total number of evaluation questions ($N = 5$ in standard benchmark).
- $K = 5$ chunks.

### 1.2 Mean Reciprocal Rank (MRR)
Measures where the ground-truth target file appears in the ranked results:
$$\text{MRR} = \frac{1}{N} \sum_{i=1}^N \frac{1}{\text{Rank}_i}$$
Where $\text{Rank}_i$ is the 1-indexed position of the first relevant chunk for question $i$. If not retrieved, reciprocal rank is $0$.

---

## 2. Evaluation Benchmark Dataset (`sample-data/eval-benchmark.json`)

The synthetic evaluation dataset tests core architectural questions against `sample-data/mini-repo`:

| ID | Evaluation Question | Ground-Truth Target | Expected Keywords |
|---|---|---|---|
| **q1** | How are customer refunds processed and what status is recorded? | `src/payment_service.py:refund_transaction` | `refund_id`, `REFUNDED`, `balance_cents` |
| **q2** | What currencies does the payment service support? | `src/payment_service.py:SUPPORTED_CURRENCIES` | `USD`, `EUR`, `GBP`, `CAD`, `INR` |
| **q3** | How does token validation verify signature and expiration? | `src/auth.py:validate_token` | `SECRET_KEY`, `hmac.compare_digest`, `expires_at` |
| **q4** | Under what conditions is PaymentGatewayTimeoutError raised? | `src/payment_service.py:process_charge` | `gateway_timeout_sec`, `PaymentGatewayTimeoutError` |
| **q5** | What custom exception types are defined in the repository? | `src/errors.py:ApplicationBaseError` | `InsufficientFundsError`, `PaymentGatewayTimeoutError` |

---

## 3. Verified Benchmark Results

Running the automated benchmark against the synthetic microservice produces:
- **Total Questions**: 5
- **Hits (Recall @ 5)**: 5 / 5 (100.0%)
- **Mean Reciprocal Rank (MRR)**: 0.7000
- **Average Retrieval Latency**: 4.2 ms
