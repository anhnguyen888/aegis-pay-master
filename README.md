# 🛡️ Aegis Pay — Ví Điện Tử Số

> Ứng dụng ví điện tử với chuyển tiền P2P real-time, xác thực OTP, và thông báo tức thời qua WebSocket.

---

## 📑 Mục lục

- [Tổng quan](#-tổng-quan)
- [Kiến trúc hệ thống](#-kiến-trúc-hệ-thống)
- [Yêu cầu hệ thống](#-yêu-cầu-hệ-thống)
- [Hướng dẫn cài đặt trên macOS](#-hướng-dẫn-cài-đặt-trên-macos)
  - [Bước 1: Cài Homebrew](#bước-1-cài-homebrew)
  - [Bước 2: Cài Git](#bước-2-cài-git)
  - [Bước 3: Cài Docker Desktop](#bước-3-cài-docker-desktop)
- [Chạy ứng dụng](#-chạy-ứng-dụng)
- [Truy cập ứng dụng](#-truy-cập-ứng-dụng)
- [Tài khoản test](#-tài-khoản-test)
- [Các lệnh quản lý](#-các-lệnh-quản-lý)
- [Cấu trúc dự án](#-cấu-trúc-dự-án)
- [API Endpoints](#-api-endpoints)
- [Tính năng chính](#-tính-năng-chính)
- [Xử lý sự cố](#-xử-lý-sự-cố)
- [Công nghệ sử dụng](#-công-nghệ-sử-dụng)

---

## 📖 Tổng quan

**Aegis Pay** là ứng dụng ví điện tử được xây dựng với kiến trúc hiện đại:

- **Frontend**: React Native (Expo) — chạy trên Web, iOS, Android
- **Backend**: Node.js + Express + Socket.IO — API RESTful + WebSocket real-time
- **Database**: PostgreSQL 16 — lưu trữ giao dịch atomic (ACID)
- **Reverse Proxy**: Nginx — phân phối request và serve static files

Toàn bộ ứng dụng được đóng gói trong **Docker Compose**, chỉ cần **một lệnh duy nhất** để chạy.

---

## 🏗 Kiến trúc hệ thống

```
┌─────────────────────────────────────────────────────────────┐
│                    Docker Compose Network                     │
│                                                              │
│  ┌────────────────┐  ┌────────────────┐  ┌──────────────┐   │
│  │   aegis-web    │  │   aegis-api    │  │   aegis-db   │   │
│  │   (Nginx)      │─▶│   (Node.js)   │─▶│  (Postgres)  │   │
│  │                │  │                │  │              │   │
│  │  /api/*  ──────│▶ │  Express API   │  │  Schema +    │   │
│  │  /socket.io/*  │  │  Socket.IO     │  │  Seed Data   │   │
│  │  /* (SPA) ──── │  │                │  │              │   │
│  └───────┬────────┘  └───────┬────────┘  └──────┬───────┘   │
│          │                   │                   │           │
└──────────│───────────────────│───────────────────│───────────┘
           │                   │                   │
       :8080               :3001              :5433
     (Trình duyệt)      (Debug API)       (DB Tools)
```

**Luồng hoạt động:**
1. Trình duyệt truy cập `http://localhost:8080`
2. Nginx serve giao diện SPA (Single Page Application)
3. Khi gọi API (`/api/*`), Nginx proxy request đến Backend
4. Khi kết nối WebSocket (`/socket.io/*`), Nginx proxy đến Backend
5. Backend xử lý logic nghiệp vụ và ghi/đọc dữ liệu từ PostgreSQL

---

## 💻 Yêu cầu hệ thống

| Phần mềm | Phiên bản tối thiểu | Mục đích |
|-----------|---------------------|----------|
| **macOS** | 12 Monterey trở lên | Hệ điều hành |
| **Docker Desktop** | 4.0+ | Chạy container |
| **Git** | 2.30+ | Clone mã nguồn |
| **RAM** | 4 GB trở lên | Docker cần ít nhất 2 GB |
| **Ổ đĩa** | 5 GB trống | Docker images + data |

> **Lưu ý**: Máy Mac cần chip **Intel** hoặc **Apple Silicon (M1/M2/M3/M4)**. Docker Desktop hỗ trợ cả hai.

---

## 🍎 Hướng dẫn cài đặt trên macOS

> Hướng dẫn này dành cho máy Mac **chưa cài đặt gì cả**. Thực hiện lần lượt từ Bước 1.

### Bước 1: Cài Homebrew

[Homebrew](https://brew.sh) là trình quản lý package phổ biến nhất trên macOS, giúp cài đặt phần mềm dễ dàng từ Terminal.

1. Mở ứng dụng **Terminal** (nhấn `Cmd + Space`, gõ `Terminal`, nhấn Enter)

2. Dán lệnh sau và nhấn Enter:

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

3. Nhập **mật khẩu máy Mac** khi được yêu cầu (khi gõ sẽ không hiện ký tự — đây là bình thường)

4. Chờ quá trình cài đặt hoàn tất (khoảng 2-5 phút)

5. **Quan trọng** — Nếu bạn dùng Mac Apple Silicon (M1/M2/M3/M4), chạy thêm:

```bash
echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
eval "$(/opt/homebrew/bin/brew shellenv)"
```

6. Kiểm tra cài đặt thành công:

```bash
brew --version
```

> ✅ Kết quả mong đợi: `Homebrew 4.x.x` (hoặc cao hơn)

---

### Bước 2: Cài Git

Git dùng để tải mã nguồn dự án về máy.

```bash
brew install git
```

Kiểm tra:

```bash
git --version
```

> ✅ Kết quả mong đợi: `git version 2.x.x`

---

### Bước 3: Cài Docker Desktop

Docker Desktop là ứng dụng giúp chạy các container (máy ảo nhẹ) trên Mac.

#### Cách 1: Cài bằng Homebrew (khuyến nghị)

```bash
brew install --cask docker
```

#### Cách 2: Tải trực tiếp

1. Truy cập: https://www.docker.com/products/docker-desktop/
2. Nhấn **Download for Mac**
3. Chọn đúng phiên bản:
   - **Apple Silicon** — cho Mac M1/M2/M3/M4
   - **Intel** — cho Mac đời cũ hơn
4. Mở file `.dmg` đã tải, kéo Docker vào thư mục Applications

#### Khởi động Docker Desktop

1. Mở **Docker Desktop** từ Applications (hoặc `Cmd + Space` → gõ `Docker`)
2. Chấp nhận điều khoản sử dụng
3. Chờ Docker khởi động — biểu tượng 🐳 trên thanh menu chuyển sang **xanh** là sẵn sàng
4. Kiểm tra trong Terminal:

```bash
docker --version
docker compose version
```

> ✅ Kết quả mong đợi:
> ```
> Docker version 27.x.x
> Docker Compose version v2.x.x
> ```

> **⚠️ Lưu ý**: Docker Desktop **phải đang chạy** (biểu tượng 🐳 trên thanh menu) trước khi thực hiện các bước tiếp theo.

---

## 🚀 Chạy ứng dụng

### 1. Tải mã nguồn

```bash
cd ~/Downloads
git clone <URL-REPO> aegis-pay-master
cd aegis-pay-master
```

> Nếu đã có thư mục `aegis-pay-master`, chỉ cần:
> ```bash
> cd ~/Downloads/aegis-pay-master
> ```

### 2. Tạo file cấu hình môi trường

```bash
cp .env.docker .env
```

### 3. Khởi động ứng dụng (một lệnh duy nhất)

```bash
docker compose up --build
```

> **Lần đầu tiên** sẽ mất khoảng **3-10 phút** (tùy tốc độ mạng) do cần tải Docker images và cài đặt dependencies.
>
> Các lần sau sẽ nhanh hơn nhiều (~15-30 giây) nhờ Docker cache.

### 4. Chờ đến khi thấy log sau

```
aegis-api  | 🛡️  Aegis Pay API listening on port 3000
aegis-api  |    Environment: development
```

### 5. Mở trình duyệt

Truy cập: **http://localhost:8080**

> 🎉 **Xong!** Ứng dụng đã sẵn sàng sử dụng.

---

### Chạy ở chế độ nền (tùy chọn)

Nếu muốn chạy ở background (không chiếm Terminal):

```bash
docker compose up --build -d
```

Xem logs:

```bash
docker compose logs -f
```

---

## 🌐 Truy cập ứng dụng

| Dịch vụ | URL | Mô tả |
|---------|-----|--------|
| **Web App** | http://localhost:8080 | Giao diện chính |
| **API Server** | http://localhost:3001 | Backend API (debug) |
| **Database** | `localhost:5433` | PostgreSQL (dùng với DBeaver, pgAdmin,...) |

### Thông tin kết nối Database (dùng cho công cụ quản trị DB)

| Thông số | Giá trị |
|----------|---------|
| Host | `localhost` |
| Port | `5433` |
| Database | `aegis_pay` |
| Username | `aegis` |
| Password | `aegis_secret_2026` |

---

## 👤 Tài khoản test

Ứng dụng có sẵn 3 tài khoản để test (đăng nhập bằng Dev Mode Quick Login):

| Tên | Số điện thoại | Email | Số dư |
|-----|--------------|-------|-------|
| **Alice Nguyen** | `0901000001` | alice@example.com | 1,000,000 VNĐ |
| **Bob Tran** | `0901000002` | bob@example.com | 1,000,000 VNĐ |
| **Carol Le** | `0901000003` | carol@example.com | 1,000,000 VNĐ |

> **Mật khẩu chung**: `password123`

---

## 🔧 Các lệnh quản lý

### Thao tác cơ bản

```bash
# Xem trạng thái các container
docker compose ps

# Xem logs real-time (tất cả services)
docker compose logs -f

# Xem logs của 1 service cụ thể
docker compose logs -f backend
docker compose logs -f postgres
docker compose logs -f frontend

# Dừng ứng dụng
docker compose down

# Dừng + xóa dữ liệu database (reset hoàn toàn)
docker compose down -v
```

### Khởi động lại

```bash
# Khởi động lại (giữ dữ liệu)
docker compose down && docker compose up --build -d

# Reset hoàn toàn (xóa sạch DB, seed lại từ đầu)
docker compose down -v && docker compose up --build -d
```

### Truy vấn Database

```bash
# Mở PostgreSQL shell
docker exec -it aegis-db psql -U aegis -d aegis_pay

# Xem số dư tất cả users
docker exec aegis-db psql -U aegis -d aegis_pay \
  -c "SELECT u.first_name, u.last_name, w.balance FROM users u JOIN wallets w ON u.user_id = w.user_id;"

# Xem lịch sử giao dịch
docker exec aegis-db psql -U aegis -d aegis_pay \
  -c "SELECT * FROM transactions ORDER BY created_at DESC;"
```

---

## 📁 Cấu trúc dự án

```
aegis-pay-master/
├── docker-compose.yml          # 🐳 Orchestration — định nghĩa 3 services
├── .env.docker                 # Biến môi trường mẫu
├── .env                        # Biến môi trường (copy từ .env.docker)
│
├── backend/                    # ⚙️ Backend API (Node.js + Express)
│   ├── Dockerfile              # Build image backend
│   ├── index.js                # Entry point — Express + Socket.IO server
│   ├── package.json            # Dependencies
│   ├── db/
│   │   ├── connection.js       # PostgreSQL connection pool
│   │   └── schema.sql          # Schema gốc (tham khảo)
│   ├── routes/
│   │   ├── auth.js             # Đăng ký, đăng nhập, OTP, dev-login
│   │   ├── transfer.js         # Chuyển tiền P2P
│   │   └── wallet.js           # Xem số dư, lịch sử giao dịch
│   ├── services/
│   │   ├── transfer.service.js # Logic chuyển tiền atomic
│   │   └── otp.service.js      # Tạo & xác thực OTP
│   └── middleware/
│       └── auth.middleware.js  # Xác thực JWT token
│
├── frontend/                   # 📱 Frontend (React Native / Expo)
│   ├── Dockerfile              # Multi-stage: Expo build → Nginx
│   ├── nginx.conf              # Reverse proxy config
│   ├── package.json            # Dependencies
│   ├── app/                    # Expo Router screens
│   │   ├── (tabs)/             # Tab navigation
│   │   │   ├── index.tsx       # Home — hiển thị số dư
│   │   │   ├── transfer.tsx    # Chuyển tiền
│   │   │   └── more.tsx        # Cài đặt, thêm
│   │   └── _layout.tsx         # Root layout
│   ├── components/             # UI components tái sử dụng
│   ├── services/
│   │   ├── api.ts              # HTTP client (Axios)
│   │   └── socket.ts           # Socket.IO client
│   └── store/
│       └── wallet.tsx          # State management
│
└── docker/                     # 🗄️ Docker init scripts
    └── db/
        ├── 01-schema.sql       # Tạo tables tự động khi khởi tạo DB
        └── 02-seed.sql         # Dữ liệu test (3 users, 1M VNĐ mỗi user)
```

---

## 📡 API Endpoints

### Authentication (`/api/auth`)

| Method | Endpoint | Mô tả |
|--------|----------|--------|
| `POST` | `/api/auth/register` | Đăng ký tài khoản mới |
| `POST` | `/api/auth/login` | Đăng nhập (phone + password) |
| `POST` | `/api/auth/verify-otp` | Xác thực mã OTP |
| `POST` | `/api/auth/dev-login` | Đăng nhập nhanh cho dev (chỉ khi NODE_ENV=development) |

### Wallet (`/api/wallet`)

| Method | Endpoint | Mô tả |
|--------|----------|--------|
| `GET` | `/api/wallet/balance` | Xem số dư hiện tại |
| `GET` | `/api/wallet/transactions` | Lịch sử giao dịch |

### Transfer (`/api/transfer`)

| Method | Endpoint | Mô tả |
|--------|----------|--------|
| `POST` | `/api/transfer/initiate` | Khởi tạo giao dịch chuyển tiền |
| `POST` | `/api/transfer/confirm` | Xác nhận bằng OTP → thực hiện chuyển tiền |

### WebSocket Events

| Event | Hướng | Mô tả |
|-------|-------|--------|
| `auth:join` | Client → Server | Tham gia room của user (nhận thông báo) |
| `transfer:received` | Server → Client | Thông báo khi nhận được tiền |
| `wallet:updated` | Server → Client | Cập nhật số dư real-time |

---

## ✨ Tính năng chính

### 1. Đăng nhập nhanh (Dev Mode)
- Chọn tài khoản test có sẵn trên màn hình login
- Chỉ hoạt động ở chế độ development

### 2. Xem số dư
- Hiển thị số dư ví trên trang Home
- Tự động cập nhật real-time qua WebSocket

### 3. Chuyển tiền P2P
- Nhập số điện thoại người nhận
- Nhập số tiền cần chuyển
- Xác thực bằng mã OTP
- Giao dịch atomic (đảm bảo toàn vẹn dữ liệu)

### 4. Thông báo real-time
- Người nhận được thông báo tức thời khi có tiền chuyển đến
- Số dư cập nhật ngay lập tức trên cả 2 bên

### 5. Lịch sử giao dịch
- Xem danh sách các giao dịch đã thực hiện
- Phân biệt tiền gửi/nhận

---

## 🔍 Xử lý sự cố

### Docker Desktop chưa chạy

```
Cannot connect to the Docker daemon
```

**Giải pháp**: Mở ứng dụng Docker Desktop, chờ biểu tượng 🐳 chuyển xanh.

---

### Port đã được sử dụng

```
Bind for 0.0.0.0:8080 failed: port is already allocated
```

**Giải pháp**: Kiểm tra và dừng ứng dụng đang sử dụng port:

```bash
# Xem ứng dụng nào đang dùng port 8080
lsof -i :8080

# Hoặc thay đổi port trong docker-compose.yml
# Ví dụ: đổi "8080:80" thành "9090:80"
```

---

### Lỗi "No space left on device"

```bash
# Dọn dẹp Docker images/containers không dùng
docker system prune -a
```

---

### Database không có dữ liệu

```bash
# Reset hoàn toàn (xóa volume cũ, tạo lại từ đầu)
docker compose down -v
docker compose up --build -d

# Kiểm tra dữ liệu
docker exec aegis-db psql -U aegis -d aegis_pay \
  -c "SELECT first_name, last_name FROM users;"
```

---

### Frontend build lỗi

```bash
# Xem log chi tiết
docker compose logs frontend

# Rebuild chỉ frontend
docker compose build --no-cache frontend
docker compose up -d
```

---

### Kiểm tra health của tất cả services

```bash
docker compose ps
```

Kết quả mong đợi — tất cả đều **healthy** hoặc **running**:

```
NAME        STATUS
aegis-db    Up (healthy)
aegis-api   Up (healthy)
aegis-web   Up (healthy)
```

---

### Xem log lỗi nhanh

```bash
# 50 dòng log cuối cùng
docker compose logs --tail=50

# Chỉ xem lỗi backend
docker compose logs backend --tail=30
```

---

## 🛠 Công nghệ sử dụng

| Layer | Công nghệ | Phiên bản |
|-------|-----------|-----------|
| **Frontend** | React Native (Expo) | SDK 54 |
| | React | 19.1.0 |
| | Expo Router | 6.x |
| | Socket.IO Client | 4.8.3 |
| **Backend** | Node.js | 20 (Alpine) |
| | Express | 5.2.1 |
| | Socket.IO | 4.8.3 |
| | PostgreSQL Driver (pg) | 8.13.3 |
| | bcrypt | 5.1.1 |
| | JSON Web Token | 9.0.2 |
| **Database** | PostgreSQL | 16 (Alpine) |
| **Proxy** | Nginx | Alpine |
| **Container** | Docker Compose | v2 |

---

## 📄 License

ISC

---

<p align="center">
  <b>🛡️ Aegis Pay</b> — Secure Digital Wallet<br/>
  Built with ❤️ using Docker, Node.js, React Native & PostgreSQL
</p>
