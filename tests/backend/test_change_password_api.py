"""Tests for POST /api/auth/change-password, the token binding behind it,
and the bcrypt 72-byte password limit."""

from datetime import datetime, timedelta, timezone

from jose import jwt

from app.auth.security import JWT_ALGORITHM, JWT_SECRET_KEY

PASSWORD = "correct-horse-battery"
NEW_PASSWORD = "a-brand-new-passphrase"


def register(client, email="alice@example.com", username="alice", password=PASSWORD):
    return client.post("/api/auth/register", json={"username": username, "email": email, "password": password})


def login(client, email="alice@example.com", password=PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def register_and_login(client, email="alice@example.com", username="alice"):
    register(client, email, username)
    token = login(client, email).json()["access_token"]
    user_id = client.get("/api/auth/me", headers=auth(token)).json()["id"]
    return token, user_id


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def change(client, token, current=PASSWORD, new=NEW_PASSWORD):
    return client.post(
        "/api/auth/change-password", headers=auth(token), json={"current_password": current, "new_password": new}
    )


# --- change-password ---------------------------------------------------------------


def test_change_password_requires_auth(client):
    response = client.post("/api/auth/change-password", json={"current_password": PASSWORD, "new_password": NEW_PASSWORD})
    assert response.status_code == 401


def test_wrong_current_password_is_a_400_never_a_401(client):
    """The frontend treats any 401 as 'your session is gone' and signs the
    user out — a typo in the current-password box must not do that."""
    token, _ = register_and_login(client)
    response = change(client, token, current="not-my-password")
    assert response.status_code == 400
    assert "current password" in response.json()["detail"].lower()
    # ...and the session is still perfectly good afterwards.
    assert client.get("/api/auth/me", headers=auth(token)).status_code == 200


def test_new_password_must_differ_from_the_current_one(client):
    token, _ = register_and_login(client)
    response = change(client, token, new=PASSWORD)
    assert response.status_code == 400
    assert "different" in response.json()["detail"].lower()


def test_new_password_must_be_at_least_8_characters(client):
    token, _ = register_and_login(client)
    assert change(client, token, new="short").status_code == 422


def test_successful_change_swaps_which_password_logs_in(client):
    token, _ = register_and_login(client)
    assert change(client, token).status_code == 200
    assert login(client, password=NEW_PASSWORD).status_code == 200
    assert login(client, password=PASSWORD).status_code == 401


def test_change_signs_out_other_sessions_but_keeps_this_one(client):
    old_token, _ = register_and_login(client)
    other_device_token = login(client).json()["access_token"]

    response = change(client, old_token)
    assert response.status_code == 200
    new_token = response.json()["access_token"]

    assert client.get("/api/auth/me", headers=auth(old_token)).status_code == 401
    assert client.get("/api/auth/me", headers=auth(other_device_token)).status_code == 401
    assert client.get("/api/auth/me", headers=auth(new_token)).status_code == 200


def test_changing_one_users_password_does_not_affect_another_users_session(client):
    alice_token, _ = register_and_login(client, "alice@example.com", "alice")
    bob_token, _ = register_and_login(client, "bob@example.com", "bob")
    change(client, alice_token)
    assert client.get("/api/auth/me", headers=auth(bob_token)).status_code == 200


# --- tokens must be bound to a password --------------------------------------------


def test_a_validly_signed_token_with_no_password_binding_is_rejected(client):
    _, user_id = register_and_login(client)
    unbound = jwt.encode(
        {"sub": str(user_id), "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM,
    )
    assert client.get("/api/auth/me", headers=auth(unbound)).status_code == 401


def test_a_token_with_a_non_numeric_subject_is_a_401_not_a_500(client):
    forged = jwt.encode(
        {"sub": "not-a-number", "exp": datetime.now(timezone.utc) + timedelta(minutes=5), "pwd": "x"},
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM,
    )
    assert client.get("/api/auth/me", headers=auth(forged)).status_code == 401


# --- the bcrypt 72-byte limit (a bug present since Phase 2: these were 500s) -------


def test_register_accepts_a_password_of_exactly_72_bytes_and_it_can_log_in(client):
    password = "a" * 72
    assert register(client, password=password).status_code == 201
    assert login(client, password=password).status_code == 200


def test_register_rejects_73_bytes_with_a_validation_error_not_a_500(client):
    assert register(client, password="a" * 73).status_code == 422


def test_register_rejects_a_short_multibyte_password_that_exceeds_72_bytes(client):
    password = "é" * 40  # 40 characters, but 80 bytes
    response = register(client, password=password)
    assert response.status_code == 422
    assert "72 bytes" in response.text


def test_login_with_an_over_long_password_is_a_clean_401_not_a_500(client):
    register(client)
    assert login(client, password="a" * 100).status_code == 401


def test_change_password_rejects_a_new_password_over_72_bytes(client):
    token, _ = register_and_login(client)
    response = change(client, token, new="é" * 40)
    assert response.status_code == 422
    assert "72 bytes" in response.text
