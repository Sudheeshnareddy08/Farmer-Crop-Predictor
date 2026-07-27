# 🧠 Customer Product Review Intelligence System

A full-stack ML-powered product review platform built with Flask, MySQL, Scikit-learn, and vanilla JavaScript.

---

## 📁 Project Structure

```
review_system/
├── app.py                          # Flask backend — all API + page routes
├── schema.sql                      # MySQL schema (users, products, reviews)
├── requirements.txt                # Python dependencies
├── README.md
│
├── ml/
│   ├── reviews_dataset.csv         # 50 labelled training samples
│   ├── train_model.py              # ML training script
│   └── (model.pkl / vectorizer.pkl auto-generated on first run)
│
├── templates/
│   ├── user_login.html             # /login
│   ├── user_signup.html            # /signup
│   ├── user.html                   # /user  (login required)
│   ├── admin_login.html            # /admin/login
│   └── admin.html                  # /admin (admin session required)
│
└── static/
    ├── css/
    │   ├── style.css               # Main stylesheet
    │   └── auth.css                # Login/Signup page styles
    ├── js/
    │   ├── common.js               # Shared: toast, apiFetch, modals, stars
    │   ├── auth.js                 # Login / signup / admin login logic
    │   ├── user.js                 # User panel: browse products, reviews
    │   └── admin.js                # Admin panel: dashboard, products, analysis
    └── images/
        └── default_product.png
```

---

## ⚙️ Setup Instructions

### 1. Install Python dependencies
```bash
pip install -r requirements.txt
```

### 2. Set up MySQL
```bash
mysql -u root -p < schema.sql
```

### 3. Update DB credentials in app.py
```python
DB_CONFIG = {
    'host':     'localhost',
    'user':     'root',
    'password': 'YOUR_PASSWORD',   # ← change this
    'database': 'review_system',
    ...
}
```

### 4. Run the app
```bash
python app.py
```

The ML model trains **automatically on first run** — no manual step needed.
You will see: `[ML] Training model...` then `[ML] Model saved.`

---

## 🌐 URL Map

| URL | Page | Access |
|-----|------|--------|
| `/` | Redirects to login | Public |
| `/login` | User login | Public |
| `/signup` | User registration | Public |
| `/user` | Browse products & submit reviews | Logged-in users |
| `/logout` | User logout | — |
| `/admin/login` | Admin login | Public |
| `/admin` | Admin dashboard | Admin only |
| `/admin/logout` | Admin logout | — |

---

## 🔑 Default Credentials

**Admin:**
- Username: `admin`
- Password: `admin123`
*(Change in `app.py` → `ADMIN_USERNAME` / `ADMIN_PASSWORD`)*

**Users:** Register via `/signup`

---

## 🔌 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/signup` | — | Register new user |
| POST | `/api/auth/login` | — | User login |
| POST | `/api/auth/admin-login` | — | Admin login |
| GET | `/api/auth/me` | — | Current session info |
| GET | `/api/products` | — | All products with stats |
| GET | `/api/products/<id>` | — | Single product |
| POST | `/api/products` | Admin | Add product |
| PUT | `/api/products/<id>` | Admin | Update product |
| DELETE | `/api/products/<id>` | Admin | Delete product |
| POST | `/api/reviews` | User | Submit review + ML prediction |
| GET | `/api/reviews/<id>` | — | Get reviews (optional ?rating=N) |
| GET | `/api/analytics/<id>` | — | ML analytics for product |
| GET | `/api/dashboard` | — | Admin dashboard stats |

---

## 🤖 Machine Learning Details

- **Model:** Logistic Regression (Scikit-learn)
- **Vectorizer:** TF-IDF with bigrams (ngram_range 1–2)
- **NLP Preprocessing:** lowercase → special char removal → stopword removal → rule-based stemming
- **Training Accuracy:** ~90%
- **Output:** `Positive` or `Negative` with confidence score (0–100%)
- **Auto-train:** If no model exists or version mismatch detected, retrains automatically

### To retrain manually:
```bash
cd ml
python train_model.py
```

---

## ⚠️ Poor Product Decision Logic

A product triggers a warning if:
- Average rating **< 2.0 stars**  OR
- More than **60% of reviews are Negative** (ML-predicted)

Admin options: **Remove product** or **Add replacement**

---

## 🎨 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Python Flask |
| Database | MySQL (PyMySQL) |
| ML | Scikit-learn, Pandas, NumPy |
| Auth | Session-based (Flask sessions, SHA-256 hashed passwords) |
