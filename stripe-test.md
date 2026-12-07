# Stripe Test Reference

## Test Cards

| Scenario                  | Card Number           | Expiry                          | CVC                        |
| ------------------------- | --------------------- | ------------------------------- | -------------------------- |
| Success (Visa)            | `4242 4242 4242 4242` | Any future date (e.g., `12/30`) | Any 3 digits (e.g., `123`) |
| Success (Mastercard)      | `5555 5555 5555 4444` | Any future date                 | Any 3 digits               |
| 3D Secure / Auth required | `4000 0027 6000 3184` | Any future date                 | Any 3 digits               |
| Declined (generic)        | `4000 0000 0000 0002` | Any future date                 | Any 3 digits               |
| Insufficient funds        | `4000 0000 0000 9995` | Any future date                 | Any 3 digits               |

## Checkout Form Fields

| Field             | Accepted Value          | Examples                               |
| ----------------- | ----------------------- | -------------------------------------- |
| Postal / ZIP code | Any valid-looking value | `6000` (Australia), `44600` (Nepal)    |
| Name              | Any test value          | `Jane Doe`                             |
| Email             | Any test value          | `test@example.com`                     |

## Local Webhook Setup

| Purpose                                              | Command                                                          |
| ---------------------------------------------------- | ---------------------------------------------------------------- |
| Forward Stripe webhooks to mark bookings `Confirmed` | `stripe listen --forward-to localhost:3000/api/webhooks/stripe`  |
