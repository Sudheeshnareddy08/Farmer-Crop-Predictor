"""
Customer Product Review Intelligence System — app.py
"""

import os, sys, pickle, re, json, hashlib, pandas as pd
from datetime import datetime
from functools import wraps
from flask import (Flask, request, jsonify, render_template,
                   send_from_directory, session, redirect, url_for)
from flask_cors import CORS
import pymysql, pymysql.cursors

# ── App Setup ─────────────────────────────────────────────
app = Flask(__name__)
CORS(app)
app.secret_key = 'review-intel-secret-2024'

ADMIN_USERNAME = 'admin'
ADMIN_PASSWORD = 'admin123'

APP_ROOT     = os.path.dirname(os.path.abspath(__file__))
UPLOAD_FOLDER = os.path.join(APP_ROOT, 'static', 'images')
ML_DIR        = os.path.join(APP_ROOT, 'ml')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# ── DB Config ─────────────────────────────────────────────
DB_CONFIG = {
    'host':        'localhost',
    'user':        'root',
    'password':    'admin',           # ← set your MySQL password
    'database':    'review_system',
    'charset':     'utf8mb4',
    'cursorclass': pymysql.cursors.DictCursor,
    'autocommit':  True,
}

def get_db():
    return pymysql.connect(**DB_CONFIG)

# ── Password Helpers ──────────────────────────────────────
def hash_password(pw):
    return hashlib.sha256(pw.encode()).hexdigest()

def check_password(pw, hashed):
    return hash_password(pw) == hashed

# ── ML ────────────────────────────────────────────────────
_model = None
_vectorizer = None

STOP_WORDS = set([
    'i','me','my','myself','we','our','ours','ourselves','you','your','yours',
    'yourself','he','him','his','himself','she','her','hers','herself','it',
    'its','itself','they','them','their','theirs','themselves','what','which',
    'who','whom','this','that','these','those','am','is','are','was','were',
    'be','been','being','have','has','had','having','do','does','did','doing',
    'a','an','the','and','but','if','or','because','as','until','while','of',
    'at','by','for','with','about','against','between','into','through',
    'during','before','after','above','below','to','from','up','down','in',
    'out','on','off','over','under','again','further','then','once','here',
    'there','when','where','why','how','all','both','each','few','more','most',
    'other','some','such','no','nor','not','only','own','same','so','than',
    'too','very','s','t','can','will','just','don','should','now','d','ll',
])

def simple_stem(word):
    for sfx in ['ing','tion','ness','ment','ful','less','ly','ed','er','est','ize','ise']:
        if word.endswith(sfx) and len(word)-len(sfx) >= 3:
            return word[:-len(sfx)]
    return word

def preprocess_text(text):
    text = re.sub(r'[^a-zA-Z\s]', '', str(text).lower().strip('"\''))
    return ' '.join(simple_stem(t) for t in text.split() if t not in STOP_WORDS and len(t) > 2)

def train_and_save_model():
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    print('[ML] Training model...')
    df = pd.read_csv(os.path.join(ML_DIR, 'reviews_dataset.csv'))
    df['processed'] = df['review_text'].apply(preprocess_text)
    vec = TfidfVectorizer(max_features=5000, ngram_range=(1,2), min_df=1)
    X   = vec.fit_transform(df['processed'])
    clf = LogisticRegression(max_iter=1000, C=1.0, random_state=42)
    clf.fit(X, df['sentiment'])
    with open(os.path.join(ML_DIR,'model.pkl'),'wb') as f:      pickle.dump(clf, f)
    with open(os.path.join(ML_DIR,'vectorizer.pkl'),'wb') as f: pickle.dump(vec, f)
    print('[ML] Model saved.')
    return clf, vec

def get_model():
    global _model, _vectorizer
    if _model is None:
        mp, vp = os.path.join(ML_DIR,'model.pkl'), os.path.join(ML_DIR,'vectorizer.pkl')
        if os.path.exists(mp) and os.path.exists(vp):
            try:
                with open(mp,'rb') as f: _model      = pickle.load(f)
                with open(vp,'rb') as f: _vectorizer = pickle.load(f)
                _vectorizer.transform(['test'])
                print('[ML] Model loaded.')
            except Exception as e:
                print(f'[ML] Load failed ({e}). Retraining...')
                _model, _vectorizer = train_and_save_model()
        else:
            _model, _vectorizer = train_and_save_model()
    return _model, _vectorizer

def predict_sentiment(text):
    try:
        m, v = get_model()
        if m is None: return 'Pending', 0.0
        vec  = v.transform([preprocess_text(text)])
        sent = m.predict(vec)[0]
        conf = float(max(m.predict_proba(vec)[0]))
        return sent, conf
    except Exception as e:
        print(f'[ML] Prediction error: {e}')
        global _model, _vectorizer
        _model = _vectorizer = None
        try:
            _model, _vectorizer = train_and_save_model()
            vec  = _vectorizer.transform([preprocess_text(text)])
            sent = _model.predict(vec)[0]
            conf = float(max(_model.predict_proba(vec)[0]))
            return sent, conf
        except:
            return 'Positive', 0.5

# ── Auth Guards ───────────────────────────────────────────
def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not session.get('is_admin'):
            return redirect(url_for('admin_login'))
        return f(*args, **kwargs)
    return decorated

def user_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not session.get('user_id'):
            return redirect(url_for('user_login'))
        return f(*args, **kwargs)
    return decorated

# ── Static image serving ──────────────────────────────────
@app.route('/static/images/<path:filename>')
def serve_image(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)

# ══════════════════════════════════════════════════════════
#  PAGE ROUTES
# ══════════════════════════════════════════════════════════

@app.route('/')
def index():
    if session.get('user_id'):
        return redirect(url_for('user_home'))
    return redirect(url_for('user_login'))

# ── User auth pages ───────────────────────────────────────
@app.route('/login', methods=['GET'])
def user_login():
    if session.get('user_id'):
        return redirect(url_for('user_home'))
    return render_template('user_login.html')

@app.route('/signup', methods=['GET'])
def user_signup():
    if session.get('user_id'):
        return redirect(url_for('user_home'))
    return render_template('user_signup.html')

@app.route('/user')
@user_required
def user_home():
    return render_template('user.html')

@app.route('/logout')
def user_logout():
    session.pop('user_id', None)
    session.pop('username', None)
    return redirect(url_for('user_login'))

# ── Admin auth pages ──────────────────────────────────────
@app.route('/admin/login', methods=['GET'])
def admin_login():
    if session.get('is_admin'):
        return redirect(url_for('admin_home'))
    return render_template('admin_login.html')

@app.route('/admin')
@admin_required
def admin_home():
    return render_template('admin.html')

@app.route('/admin/logout')
def admin_logout():
    session.pop('is_admin', None)
    return redirect(url_for('admin_login'))

# ══════════════════════════════════════════════════════════
#  API: USER AUTH
# ══════════════════════════════════════════════════════════

@app.route('/api/auth/signup', methods=['POST'])
def api_signup():
    try:
        data     = request.get_json()
        username = data.get('username','').strip()
        email    = data.get('email','').strip().lower()
        password = data.get('password','').strip()

        if not username or not email or not password:
            return jsonify({'success': False, 'error': 'All fields are required'}), 400
        if len(password) < 6:
            return jsonify({'success': False, 'error': 'Password must be at least 6 characters'}), 400
        if not re.match(r'^[\w\.-]+@[\w\.-]+\.\w+$', email):
            return jsonify({'success': False, 'error': 'Invalid email address'}), 400

        conn = get_db()
        with conn.cursor() as cur:
            cur.execute("SELECT user_id FROM users WHERE email=%s OR username=%s", (email, username))
            if cur.fetchone():
                conn.close()
                return jsonify({'success': False, 'error': 'Email or username already exists'}), 400
            cur.execute(
                "INSERT INTO users (username, email, password) VALUES (%s,%s,%s)",
                (username, email, hash_password(password))
            )
            user_id = cur.lastrowid
        conn.close()
        session['user_id']  = user_id
        session['username'] = username
        return jsonify({'success': True, 'message': 'Account created!', 'username': username})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/auth/login', methods=['POST'])
def api_login():
    try:
        data     = request.get_json()
        email    = data.get('email','').strip().lower()
        password = data.get('password','').strip()

        if not email or not password:
            return jsonify({'success': False, 'error': 'Email and password are required'}), 400

        conn = get_db()
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM users WHERE email=%s", (email,))
            user = cur.fetchone()
        conn.close()

        if not user or not check_password(password, user['password']):
            return jsonify({'success': False, 'error': 'Invalid email or password'}), 401

        session['user_id']  = user['user_id']
        session['username'] = user['username']
        return jsonify({'success': True, 'message': 'Login successful!', 'username': user['username']})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/auth/admin-login', methods=['POST'])
def api_admin_login():
    data = request.get_json()
    if data.get('username') == ADMIN_USERNAME and data.get('password') == ADMIN_PASSWORD:
        session['is_admin'] = True
        return jsonify({'success': True})
    return jsonify({'success': False, 'error': 'Invalid credentials'}), 401

@app.route('/api/auth/me', methods=['GET'])
def api_me():
    if session.get('user_id'):
        return jsonify({'logged_in': True, 'username': session.get('username'), 'user_id': session.get('user_id')})
    return jsonify({'logged_in': False})

# ══════════════════════════════════════════════════════════
#  API: PRODUCTS
# ══════════════════════════════════════════════════════════

@app.route('/api/products', methods=['GET'])
def get_products():
    try:
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute("""
                SELECT p.*,
                    COUNT(r.review_id)       AS total_reviews,
                    COALESCE(AVG(r.rating),0) AS avg_rating
                FROM products p
                LEFT JOIN reviews r ON p.product_id = r.product_id
                GROUP BY p.product_id
                ORDER BY p.created_at DESC
            """)
            products = cur.fetchall()
        conn.close()
        for p in products:
            p['avg_rating'] = float(p['avg_rating'] or 0)
        return jsonify({'success': True, 'products': products})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/products/<int:pid>', methods=['GET'])
def get_product(pid):
    try:
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM products WHERE product_id=%s", (pid,))
            product = cur.fetchone()
        conn.close()
        if not product:
            return jsonify({'success': False, 'error': 'Not found'}), 404
        return jsonify({'success': True, 'product': product})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/products', methods=['POST'])
@admin_required
def add_product():
    try:
        name        = request.form.get('name','').strip()
        description = request.form.get('description','').strip()
        image_path  = '/static/images/default_product.png'

        if not name:
            return jsonify({'success': False, 'error': 'Product name required'}), 400

        if 'image' in request.files:
            f = request.files['image']
            if f and f.filename:
                ext = f.filename.rsplit('.',1)[-1].lower()
                if ext in ['jpg','jpeg','png','gif','webp']:
                    fname = f"{re.sub(r'[^a-zA-Z0-9_-]','_',name)}_{int(datetime.now().timestamp())}.{ext}"
                    f.save(os.path.join(UPLOAD_FOLDER, fname))
                    image_path = f'/static/images/{fname}'

        conn = get_db()
        with conn.cursor() as cur:
            cur.execute("INSERT INTO products (name,description,image_path) VALUES (%s,%s,%s)",
                        (name, description, image_path))
            pid = cur.lastrowid
        conn.close()
        return jsonify({'success': True, 'product_id': pid})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/products/<int:pid>', methods=['PUT'])
@admin_required
def update_product(pid):
    try:
        name        = request.form.get('name','').strip()
        description = request.form.get('description','').strip()
        if not name:
            return jsonify({'success': False, 'error': 'Name required'}), 400

        conn = get_db()
        with conn.cursor() as cur:
            if 'image' in request.files:
                f = request.files['image']
                if f and f.filename:
                    ext = f.filename.rsplit('.',1)[-1].lower()
                    if ext in ['jpg','jpeg','png','gif','webp']:
                        fname = f"{re.sub(r'[^a-zA-Z0-9_-]','_',name)}_{int(datetime.now().timestamp())}.{ext}"
                        f.save(os.path.join(UPLOAD_FOLDER, fname))
                        cur.execute("UPDATE products SET name=%s,description=%s,image_path=%s WHERE product_id=%s",
                                    (name, description, f'/static/images/{fname}', pid))
                        conn.close()
                        return jsonify({'success': True})
            cur.execute("UPDATE products SET name=%s,description=%s WHERE product_id=%s",
                        (name, description, pid))
        conn.close()
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/products/<int:pid>', methods=['DELETE'])
@admin_required
def delete_product(pid):
    try:
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute("DELETE FROM products WHERE product_id=%s", (pid,))
        conn.close()
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ══════════════════════════════════════════════════════════
#  API: REVIEWS
# ══════════════════════════════════════════════════════════

@app.route('/api/reviews/check/<int:product_id>', methods=['GET'])
@user_required
def check_existing_review(product_id):
    """Check if the logged-in user already reviewed this product."""
    try:
        user_id = session.get('user_id')
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute(
                "SELECT review_id, rating, review_text FROM reviews WHERE product_id=%s AND user_id=%s",
                (product_id, user_id)
            )
            existing = cur.fetchone()
        conn.close()
        if existing:
            return jsonify({'success': True, 'exists': True, 'review': existing})
        return jsonify({'success': True, 'exists': False})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/reviews/<int:review_id>', methods=['PUT'])
@user_required
def update_review(review_id):
    """Edit an existing review — only the owner can edit."""
    try:
        data        = request.get_json()
        rating      = int(data.get('rating', 0))
        review_text = data.get('review_text','').strip()
        user_id     = session.get('user_id')

        if not review_text:
            return jsonify({'success': False, 'error': 'Review text required'}), 400
        if not 1 <= rating <= 5:
            return jsonify({'success': False, 'error': 'Rating must be 1–5'}), 400

        # Verify ownership
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute("SELECT user_id FROM reviews WHERE review_id=%s", (review_id,))
            row = cur.fetchone()
            if not row or row['user_id'] != user_id:
                conn.close()
                return jsonify({'success': False, 'error': 'Not authorised to edit this review'}), 403

            sentiment, confidence = predict_sentiment(review_text)
            cur.execute(
                "UPDATE reviews SET rating=%s, review_text=%s, sentiment=%s, sentiment_confidence=%s WHERE review_id=%s",
                (rating, review_text, sentiment, confidence, review_id)
            )
        conn.close()
        return jsonify({'success': True, 'sentiment': sentiment, 'confidence': round(confidence*100, 1)})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/reviews', methods=['POST'])
@user_required
def submit_review():
    try:
        data        = request.get_json()
        product_id  = data.get('product_id')
        rating      = int(data.get('rating', 0))
        review_text = data.get('review_text','').strip()
        user_id     = session.get('user_id')

        if not product_id or not review_text:
            return jsonify({'success': False, 'error': 'Product ID and review text required'}), 400
        if not 1 <= rating <= 5:
            return jsonify({'success': False, 'error': 'Rating must be 1–5'}), 400

        # Block duplicate review — one per user per product
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute(
                "SELECT review_id FROM reviews WHERE product_id=%s AND user_id=%s",
                (product_id, user_id)
            )
            if cur.fetchone():
                conn.close()
                return jsonify({'success': False, 'error': 'already_reviewed'}), 400

        sentiment, confidence = predict_sentiment(review_text)

        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO reviews (product_id,user_id,rating,review_text,sentiment,sentiment_confidence) VALUES (%s,%s,%s,%s,%s,%s)",
                (product_id, user_id, rating, review_text, sentiment, confidence)
            )
            rid = cur.lastrowid
        conn.close()
        return jsonify({'success': True, 'review_id': rid,
                        'sentiment': sentiment, 'confidence': round(confidence*100,1)})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/reviews/<int:pid>', methods=['GET'])
def get_reviews(pid):
    try:
        rating = request.args.get('rating')
        conn   = get_db()
        with conn.cursor() as cur:
            if rating:
                cur.execute("""
                    SELECT r.*, u.username FROM reviews r
                    LEFT JOIN users u ON r.user_id=u.user_id
                    WHERE r.product_id=%s AND r.rating=%s ORDER BY r.created_at DESC
                """, (pid, rating))
            else:
                cur.execute("""
                    SELECT r.*, u.username FROM reviews r
                    LEFT JOIN users u ON r.user_id=u.user_id
                    WHERE r.product_id=%s ORDER BY r.created_at DESC
                """, (pid,))
            reviews = cur.fetchall()
        conn.close()
        for r in reviews:
            r['created_at'] = str(r['created_at'])
        return jsonify({'success': True, 'reviews': reviews})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/analytics/<int:pid>', methods=['GET'])
def get_analytics(pid):
    try:
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute("""
                SELECT COUNT(*) AS total,
                    COALESCE(AVG(rating),0) AS avg_rating,
                    SUM(CASE WHEN sentiment='Positive' THEN 1 ELSE 0 END) AS positive_count,
                    SUM(CASE WHEN sentiment='Negative' THEN 1 ELSE 0 END) AS negative_count
                FROM reviews WHERE product_id=%s
            """, (pid,))
            stats = cur.fetchone()
            cur.execute("SELECT rating, COUNT(*) AS count FROM reviews WHERE product_id=%s GROUP BY rating", (pid,))
            star_data = cur.fetchall()
        conn.close()

        total    = stats['total'] or 0
        avg      = float(stats['avg_rating'] or 0)
        positive = stats['positive_count'] or 0
        negative = stats['negative_count'] or 0
        neg_pct  = (negative/total*100) if total else 0
        warning  = total > 0 and (avg < 2 or neg_pct > 60)

        star_counts = {str(i): 0 for i in range(1,6)}
        for row in star_data:
            star_counts[str(row['rating'])] = row['count']

        return jsonify({'success': True, 'analytics': {
            'total': total, 'avg_rating': round(avg,2),
            'positive': positive, 'negative': negative,
            'neg_pct': round(neg_pct,1), 'star_counts': star_counts,
            'warning': warning,
            'warning_msg': '⚠ This product has poor customer feedback' if warning else ''
        }})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/dashboard', methods=['GET'])
def dashboard():
    try:
        conn = get_db()
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS c FROM products");           total_products = cur.fetchone()['c']
            cur.execute("SELECT COUNT(*) AS c FROM reviews");            total_reviews  = cur.fetchone()['c']
            cur.execute("SELECT COUNT(*) AS c FROM users");              total_users    = cur.fetchone()['c']
            cur.execute("SELECT COUNT(*) AS c FROM reviews WHERE sentiment='Positive'"); positive = cur.fetchone()['c']
            cur.execute("SELECT COUNT(*) AS c FROM reviews WHERE sentiment='Negative'"); negative = cur.fetchone()['c']
            cur.execute("""
                SELECT p.product_id, p.name,
                    COALESCE(AVG(r.rating),0) AS avg_rating,
                    COUNT(r.review_id) AS total_reviews,
                    SUM(CASE WHEN r.sentiment='Negative' THEN 1 ELSE 0 END) AS neg_count
                FROM products p
                LEFT JOIN reviews r ON p.product_id=r.product_id
                GROUP BY p.product_id
                HAVING total_reviews > 0 AND (avg_rating < 2 OR (neg_count/total_reviews)*100 > 60)
            """)
            poor = cur.fetchall()
        conn.close()
        for p in poor:
            p['avg_rating'] = float(p['avg_rating'] or 0)
        return jsonify({'success': True, 'stats': {
            'total_products': total_products, 'total_reviews': total_reviews,
            'total_users': total_users, 'positive': positive,
            'negative': negative, 'poor_products': poor
        }})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ══════════════════════════════════════════════════════════
#  SEED DATA — Loaded from products_dataset.csv on first run
# ══════════════════════════════════════════════════════════

def download_product_image(image_url, product_name):
    """Download image from URL and save to static/images/. Returns local path."""
    try:
        import urllib.request
        # Build a safe filename from product name
        safe_name  = re.sub(r'[^a-zA-Z0-9_-]', '_', product_name.lower())
        ext        = image_url.split('?')[0].rsplit('.', 1)[-1]
        ext        = ext if ext in ['jpg','jpeg','png','webp','gif'] else 'jpg'
        filename   = f'{safe_name}.{ext}'
        local_path = os.path.join(UPLOAD_FOLDER, filename)

        # Skip download if already exists
        if os.path.exists(local_path):
            return f'/static/images/{filename}'

        headers = {'User-Agent': 'Mozilla/5.0'}
        req     = urllib.request.Request(image_url, headers=headers)
        with urllib.request.urlopen(req, timeout=10) as response:
            with open(local_path, 'wb') as f:
                f.write(response.read())

        print(f'[SEED] Downloaded image for: {product_name}')
        return f'/static/images/{filename}'
    except Exception as e:
        print(f'[SEED] Could not download image for {product_name}: {e}')
        return '/static/images/default_product.png'


def seed_default_products():
    """Read products_dataset.csv, download images, and insert into DB if table is empty."""
    try:
        csv_path = os.path.join(ML_DIR, 'products_dataset.csv')
        if not os.path.exists(csv_path):
            print('[SEED] products_dataset.csv not found. Skipping seed.')
            return

        products_df = pd.read_csv(csv_path)
        required_cols = {'name', 'description'}
        if not required_cols.issubset(products_df.columns):
            print(f'[SEED] CSV missing columns. Required: name, description')
            return

        conn = get_db()
        with conn.cursor() as cur:
            cur.execute('SELECT COUNT(*) AS c FROM products')
            count = cur.fetchone()['c']
            if count == 0:
                print('[SEED] No products found. Loading from products_dataset.csv...')
                inserted = 0
                for _, row in products_df.iterrows():
                    name        = str(row['name']).strip()
                    description = str(row['description']).strip()
                    if not name:
                        continue

                    # Download image if image_url column exists
                    if 'image_url' in products_df.columns and pd.notna(row.get('image_url')):
                        image_path = download_product_image(str(row['image_url']).strip(), name)
                    elif 'image_path' in products_df.columns and pd.notna(row.get('image_path')):
                        image_path = str(row['image_path']).strip()
                    else:
                        image_path = '/static/images/default_product.png'

                    cur.execute(
                        'INSERT INTO products (name, description, image_path) VALUES (%s, %s, %s)',
                        (name, description, image_path)
                    )
                    inserted += 1
                print(f'[SEED] {inserted} products inserted from CSV.')
            else:
                print(f'[SEED] {count} product(s) already exist. Skipping seed.')
        conn.close()
    except Exception as e:
        print(f'[SEED] Error seeding products: {e}')


def seed_default_reviews():
    """Read reviews_seed.csv and insert reviews if reviews table is empty."""
    try:
        csv_path = os.path.join(ML_DIR, 'reviews_seed.csv')
        if not os.path.exists(csv_path):
            print('[SEED] reviews_seed.csv not found. Skipping review seed.')
            return

        reviews_df = pd.read_csv(csv_path)
        required_cols = {'product_name', 'rating', 'review_text'}
        if not required_cols.issubset(reviews_df.columns):
            print(f'[SEED] Reviews CSV missing columns. Required: {required_cols}')
            return

        conn = get_db()
        with conn.cursor() as cur:
            # Only seed if reviews table is empty
            cur.execute('SELECT COUNT(*) AS c FROM reviews')
            count = cur.fetchone()['c']
            if count > 0:
                print(f'[SEED] {count} review(s) already exist. Skipping review seed.')
                conn.close()
                return

            # Get all products as a name->id map
            cur.execute('SELECT product_id, name FROM products')
            products = {row['name']: row['product_id'] for row in cur.fetchall()}

            print('[SEED] Seeding reviews from reviews_seed.csv...')
            inserted = 0
            skipped  = 0
            for _, row in reviews_df.iterrows():
                product_name = str(row['product_name']).strip()
                rating       = int(row['rating'])
                review_text  = str(row['review_text']).strip()

                if product_name not in products:
                    skipped += 1
                    continue

                product_id = products[product_name]
                # Predict sentiment using ML model
                sentiment, confidence = predict_sentiment(review_text)

                cur.execute(
                    'INSERT INTO reviews (product_id, user_id, rating, review_text, sentiment, sentiment_confidence) VALUES (%s, %s, %s, %s, %s, %s)',
                    (product_id, None, rating, review_text, sentiment, confidence)
                )
                inserted += 1

            print(f'[SEED] {inserted} reviews inserted. {skipped} skipped (product not found).')
        conn.close()
    except Exception as e:
        print(f'[SEED] Error seeding reviews: {e}')


if __name__ == '__main__':
    # Pre-load ML model at startup so first review is instant
    print('[ML] Loading model at startup...')
    get_model()
    # Insert default products if DB is empty
    seed_default_products()
    # Insert seed reviews if DB is empty
    seed_default_reviews()
    app.run(debug=True, host='0.0.0.0', port=5000)