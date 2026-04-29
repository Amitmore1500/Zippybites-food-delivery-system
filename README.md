# 🍔 ZippyBites - Food Delivery App

ZippyBites is a full-stack Food Delivery Web Application with **Frontend**, **Backend**, and **Admin Panel**.

---

## ✨ Features

### 👤 User Side (Frontend)

* 🏠 Browse food items
* 🔍 Search & filter food
* 🛒 Add to cart
* ➕➖ Update cart quantity
* 💳 Place orders
* 📦 Order tracking (if implemented)

---

### 🛠️ Admin Panel

* 🔐 Secure admin login
* ➕ Add new food items
* ✏️ Update food details
* ❌ Delete food items
* 📦 Manage orders
* 📊 Dashboard overview

---

### ⚙️ Backend

* 🔗 REST API integration
* 🔐 Authentication (JWT)
* 🗄️ Database management (MongoDB)
* 📦 Order management system
* 👨‍💼 Admin creation via command

---

### 💡 Other Features

* ⚡ Fast performance using Vite
* 📱 Responsive design

---

## 📁 Project Structure

```bash
ZippyBites/
│
├── backend/      # Backend server
├── frontend/     # User website
├── admin/        # Admin panel
└── README.md
```

---

## ⚙️ Setup Instructions

### 1️⃣ Clone the Repository

```bash
git clone https://github.com/Amitmore1500/Zippybites-food-delivery-system.git
cd zippybites
```

---

## 📦 Install Dependencies (node_modules)

Run the following commands in each folder:

### Backend

```bash
cd backend
npm install
```

### Frontend

```bash
cd frontend
npm install
```

### Admin

```bash
cd admin
npm install
```


---

## 🚀 Run the Project

Open **3 terminals** in VS Code.

---

### 1️⃣ Run Backend

```bash
cd backend
npm run server
```

If not working:

```bash
npm start
```

Backend runs on:

```
http://localhost:4000
```

---

### 2️⃣ Run Frontend

```bash
cd frontend
npm run dev
```

Frontend runs on:

```
http://localhost:5173
```

---

### 3️⃣ Run Admin Panel

```bash
cd admin
npm run dev
```

Admin panel runs on:

```
http://localhost:5174
```

---

## 👨‍💼 Create Admin User

Run this command inside **backend folder**:

```bash
npm run seed-admin -- --email admin@example.com --password Admin@123 --name Admin
```

### Example

```bash
npm run seed-admin -- --email amit@example.com --password Admin@123 --name Amit
```

---

## 🔐 Environment Variables

Create a `.env` file inside **backend folder**:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
PORT=4000
```

---

## 🛠️ Tech Stack

* Frontend: React.js + Vite
* Backend: Node.js + Express.js
* Database: MongoDB
* Styling: CSS

---

## 📌 Important Notes

* ✅ Run `npm install` in all folders
* ▶️ Start backend first, then frontend and admin

---

## 👨‍💻 Author

* Amit More
* GitHub: https://github.com/Amitmore1500
