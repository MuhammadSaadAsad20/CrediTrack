# Rust backend with PostgreSQL and an embedded ONNX model

The proposal named Firebase (phone OTP, Firestore, Cloud Functions, FCM) plus a Python FastAPI service for the AI model. We replaced that with a single Rust backend: Twilio for OTP SMS, PostgreSQL through SQLx, the risk model trained in Python and exported to ONNX so Rust runs predictions itself, and Expo Push for **Due Reminders**. The app stays React Native (Expo) and the admin panel stays React.

## Considered Options

- **Firebase + FastAPI (the proposal)**: fastest to start, but Firestore's loose typing is a poor fit for money amounts, relational queries such as finding a **Debt Cycle** are awkward, and a separate Python server must run in production.
- **Rust + SQLite**: simpler to set up, but SQLite locks the whole file on every write, which breaks with many **Borrowers** at once.

## Consequences

- Python never runs on the server, so the per-prediction SHAP explanations the proposal promises must be produced another way (computed in Rust from the exported tree model, or from model contributions exported alongside it).
- This changes the "Resources Involved" section of the approved proposal, so the supervisor must be told.
