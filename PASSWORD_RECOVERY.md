# Password recovery

Set RESEND_API_KEY and RESET_EMAIL_FROM in backend/.env for local testing. Use a verified sender. Set the same names in the host's backend environment before deployment. Never put a mail key into VITE variables or source control. Restart the backend after changes.

Links target http://localhost:5173 during development and https://ignite-ai-marketing.onrender.com in production. Keep click tracking disabled for password emails. Check delivery in Resend. Requests return a generic message to protect account privacy. Missing configuration returns 503. Sending failures invalidate the token.

Links expire after 15 minutes. Only the token digest is stored. Successful resets invalidate previous sessions. The owner authenticator policy stays unchanged.

Drafts stay in the open workspace while switching sidebar features. Reload, logout, full-page redirect or expired session ends this in-memory state. Use saved posts for longer storage.
