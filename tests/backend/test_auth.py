"""
Authentication tests: registration, login, JWT issuance, and the
protected /api/auth/me route.
"""

VALID_USER = {"username": "alice", "email": "alice@example.com", "password": "correct-horse-battery"}


def register(client, **overrides):
    payload = {**VALID_USER, **overrides}
    return client.post("/api/auth/register", json=payload)


def test_register_success_returns_public_fields_only(client):
    response = register(client)
    assert response.status_code == 201

    data = response.json()
    assert data["username"] == "alice"
    assert data["email"] == "alice@example.com"
    assert "id" in data and "created_at" in data
    assert "password" not in data
    assert "hashed_password" not in data


def test_register_duplicate_email_is_rejected(client):
    register(client)
    response = register(client, username="alice2")
    assert response.status_code == 409


def test_register_duplicate_username_is_rejected(client):
    register(client)
    response = register(client, email="someone-else@example.com")
    assert response.status_code == 409


def test_register_rejects_weak_password(client):
    response = register(client, email="bob@example.com", username="bob", password="short")
    assert response.status_code == 422


def test_register_rejects_invalid_email(client):
    response = register(client, email="not-an-email")
    assert response.status_code == 422


def test_login_success_returns_bearer_token(client):
    register(client)
    response = client.post("/api/auth/login", json={"email": VALID_USER["email"], "password": VALID_USER["password"]})
    assert response.status_code == 200

    data = response.json()
    assert data["token_type"] == "bearer"
    assert len(data["access_token"]) > 20


def test_login_wrong_password_is_rejected(client):
    register(client)
    response = client.post("/api/auth/login", json={"email": VALID_USER["email"], "password": "wrong-password"})
    assert response.status_code == 401


def test_login_unknown_email_is_rejected(client):
    response = client.post("/api/auth/login", json={"email": "ghost@example.com", "password": "whatever123"})
    assert response.status_code == 401


def test_login_error_message_does_not_reveal_which_field_was_wrong(client):
    register(client)
    wrong_password = client.post("/api/auth/login", json={"email": VALID_USER["email"], "password": "wrong"})
    unknown_email = client.post("/api/auth/login", json={"email": "ghost@example.com", "password": "whatever123"})
    assert wrong_password.json()["detail"] == unknown_email.json()["detail"]


def test_me_requires_a_token(client):
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_me_rejects_a_malformed_token(client):
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-real-token"})
    assert response.status_code == 401


def test_me_returns_current_user_for_a_valid_token(client):
    register(client)
    login = client.post("/api/auth/login", json={"email": VALID_USER["email"], "password": VALID_USER["password"]})
    token = login.json()["access_token"]

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    assert response.json()["username"] == "alice"
