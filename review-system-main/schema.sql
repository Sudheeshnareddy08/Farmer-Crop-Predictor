-- Customer Product Review Intelligence System
-- Database Schema

CREATE DATABASE IF NOT EXISTS review_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE review_system;

CREATE TABLE IF NOT EXISTS users (
    user_id    INT AUTO_INCREMENT PRIMARY KEY,
    username   VARCHAR(100) NOT NULL UNIQUE,
    email      VARCHAR(255) NOT NULL UNIQUE,
    password   VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
    product_id  INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(255) NOT NULL,
    description TEXT,
    image_path  VARCHAR(500),
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reviews (
    review_id            INT AUTO_INCREMENT PRIMARY KEY,
    product_id           INT NOT NULL,
    user_id              INT,
    rating               INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    review_text          TEXT NOT NULL,
    sentiment            VARCHAR(50) DEFAULT 'Pending',
    sentiment_confidence FLOAT DEFAULT 0.0,
    created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id)    REFERENCES users(user_id) ON DELETE SET NULL
);