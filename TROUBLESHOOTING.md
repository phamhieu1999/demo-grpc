# Troubleshooting Guide

## Lỗi thường gặp và cách khắc phục

### 1. Lỗi: "No connection established. Error: connect ECONNREFUSED 127.0.0.1:5000"

**Nguyên nhân:** Server gRPC chưa được khởi động.

**Giải pháp:**

```bash
# Cách 1: Khởi động server thủ công
npm run start:prod

# Cách 2: Sử dụng script tự động
npm run start:server

# Cách 3: Kiểm tra server có đang chạy không
npm run check:server
```

**Lưu ý:** Đảm bảo server đã khởi động hoàn toàn (thấy log "gRPC Microservice is listening") trước khi chạy test.

---

### 2. Lỗi: "E11000 duplicate key error collection: user-service.users index: email_1"

**Nguyên nhân:** Email đã tồn tại trong database (unique constraint).

**Giải pháp:**

```bash
# Xóa dữ liệu test cũ
mongosh user-service --eval "db.users.deleteMany({})"

# Hoặc sử dụng email unique trong test (đã được fix trong test script)
```

**Lưu ý:** Test script đã được cập nhật để tự động tạo email unique mỗi lần chạy.

---

### 3. Lỗi: "MongoDB connection failed"

**Nguyên nhân:** MongoDB chưa được khởi động.

**Giải pháp:**

```bash
# Khởi động MongoDB tự động
./start-mongodb.sh

# Hoặc sử dụng Docker
docker run -d -p 27017:27017 mongo:7

# Hoặc sử dụng docker-compose
docker-compose up -d mongodb
```

---

### 4. Lỗi: "Port 5000 already in use"

**Nguyên nhân:** Port 5000 đã được sử dụng bởi process khác.

**Giải pháp:**

```bash
# Tìm và kill process đang sử dụng port 5000
lsof -ti:5000 | xargs kill -9

# Hoặc sử dụng port khác
GRPC_URL=0.0.0.0:5001 npm run start:prod
```

---

### 5. Lỗi: "Cannot find module" hoặc build errors

**Nguyên nhân:** Dependencies chưa được cài đặt hoặc code chưa được build.

**Giải pháp:**

```bash
# Cài đặt dependencies
npm install

# Build project
npm run build

# Kiểm tra lỗi TypeScript
npm run lint
```

---

## Scripts hữu ích

### Khởi động server tự động

```bash
npm run start:server
```

Script này sẽ:
- Kiểm tra server có đang chạy không
- Build project nếu cần
- Kiểm tra MongoDB
- Khởi động server và đợi sẵn sàng

### Kiểm tra server

```bash
npm run check:server
```

Kiểm tra xem server có đang chạy trên port 5000 không.

---

## Quy trình test đúng

1. **Khởi động MongoDB:**
   ```bash
   ./start-mongodb.sh
   ```

2. **Khởi động gRPC Server:**
   ```bash
   npm run start:prod
   # Hoặc
   npm run start:server
   ```

3. **Đợi server sẵn sàng:**
   - Kiểm tra log: `tail -f server.log`
   - Tìm dòng: "gRPC Microservice is listening"

4. **Chạy test:**
   ```bash
   npm run test:communication
   npm run test:grpc
   npm run test:product
   ```

---

## Debug Tips

### Xem server logs

```bash
tail -f server.log
```

### Kiểm tra MongoDB connections

```bash
mongosh user-service --eval "db.users.countDocuments()"
mongosh product-service --eval "db.products.countDocuments()"
```

### Test gRPC connection thủ công

```bash
# Sử dụng grpcurl (nếu đã cài)
grpcurl -plaintext localhost:5000 list
```

---

## Common Issues Summary

| Lỗi | Nguyên nhân | Giải pháp |
|-----|------------|-----------|
| ECONNREFUSED | Server chưa chạy | `npm run start:prod` |
| Duplicate key | Email đã tồn tại | Xóa data hoặc dùng email unique |
| MongoDB error | MongoDB chưa chạy | `./start-mongodb.sh` |
| Port in use | Port bị chiếm | Kill process hoặc đổi port |
| Module not found | Chưa build | `npm run build` |

---

## Liên hệ

Nếu gặp vấn đề khác, kiểm tra:
1. Server logs: `server.log`
2. MongoDB logs
3. Network connectivity
4. Environment variables trong `.env`

