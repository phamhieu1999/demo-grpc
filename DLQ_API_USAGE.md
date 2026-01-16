# DLQ API - Lấy Lại Thông Tin Đã Đẩy Vào DLQ

## 📋 Tổng Quan

API để xem, quản lý và reprocess các messages đã được đẩy vào Dead Letter Queue.

**Base URL:** `http://localhost:3001/api/dlq` (User Service)

---

## 🔍 API Endpoints

### **1. Lấy Tất Cả DLQ Messages**

```http
GET /api/dlq?page=1&limit=10&serviceName=user-service&originalTopic=user.get.byId&reprocessed=false
```

**Query Parameters:**
- `page` (optional): Số trang (default: 1)
- `limit` (optional): Số items mỗi trang (default: 10)
- `serviceName` (optional): Lọc theo service (user-service, cart-service, order-service)
- `originalTopic` (optional): Lọc theo topic gốc
- `reprocessed` (optional): Lọc theo trạng thái reprocessed (true/false)

**Response:**
```json
{
  "messages": [
    {
      "id": "65a1b2c3d4e5f6g7h8i9j0k1",
      "originalTopic": "user.get.byId",
      "originalMessage": { "id": "user123" },
      "error": {
        "message": "User not found",
        "stack": "...",
        "name": "Error"
      },
      "failedAt": "2024-01-15T10:30:00.000Z",
      "retryCount": 3,
      "serviceName": "user-service",
      "reprocessed": false,
      "reprocessedAt": null,
      "reprocessedBy": null,
      "createdAt": "2024-01-15T10:30:00.000Z",
      "updatedAt": "2024-01-15T10:30:00.000Z"
    }
  ],
  "total": 25,
  "page": 1,
  "limit": 10
}
```

**Ví dụ:**
```bash
# Lấy tất cả DLQ messages
curl http://localhost:3001/api/dlq

# Lọc theo service
curl http://localhost:3001/api/dlq?serviceName=user-service

# Lọc theo topic
curl http://localhost:3001/api/dlq?originalTopic=user.get.byId

# Lọc chưa reprocess
curl http://localhost:3001/api/dlq?reprocessed=false

# Kết hợp filters
curl "http://localhost:3001/api/dlq?serviceName=user-service&reprocessed=false&page=1&limit=20"
```

---

### **2. Lấy DLQ Message Theo ID**

```http
GET /api/dlq/:id
```

**Response:**
```json
{
  "id": "65a1b2c3d4e5f6g7h8i9j0k1",
  "originalTopic": "user.get.byId",
  "originalMessage": { "id": "user123" },
  "error": {
    "message": "User not found",
    "stack": "...",
    "name": "Error"
  },
  "failedAt": "2024-01-15T10:30:00.000Z",
  "retryCount": 3,
  "serviceName": "user-service",
  "reprocessed": false,
  "reprocessedAt": null,
  "reprocessedBy": null,
  "createdAt": "2024-01-15T10:30:00.000Z",
  "updatedAt": "2024-01-15T10:30:00.000Z"
}
```

**Ví dụ:**
```bash
curl http://localhost:3001/api/dlq/65a1b2c3d4e5f6g7h8i9j0k1
```

---

### **3. Reprocess DLQ Message**

Gửi lại message vào topic gốc để xử lý lại.

```http
POST /api/dlq/:id/reprocess
Content-Type: application/json

{
  "userId": "admin123" // optional
}
```

**Response:**
```json
{
  "success": true,
  "message": "Message reprocessed successfully"
}
```

**Ví dụ:**
```bash
# Reprocess message
curl -X POST http://localhost:3001/api/dlq/65a1b2c3d4e5f6g7h8i9j0k1/reprocess \
  -H "Content-Type: application/json" \
  -d '{"userId": "admin123"}'

# Reprocess không cần userId
curl -X POST http://localhost:3001/api/dlq/65a1b2c3d4e5f6g7h8i9j0k1/reprocess
```

**Lưu ý:**
- Message sẽ được gửi lại vào `originalTopic`
- Message sẽ được đánh dấu `reprocessed: true`
- Không thể reprocess message đã được reprocess trước đó

---

### **4. Xóa DLQ Message**

```http
DELETE /api/dlq/:id
```

**Response:**
```json
{
  "success": true,
  "message": "DLQ message deleted successfully"
}
```

**Ví dụ:**
```bash
curl -X DELETE http://localhost:3001/api/dlq/65a1b2c3d4e5f6g7h8i9j0k1
```

---

### **5. Thống Kê DLQ Messages**

```http
GET /api/dlq/statistics/summary
```

**Response:**
```json
{
  "total": 150,
  "byService": {
    "user-service": 50,
    "cart-service": 40,
    "order-service": 60
  },
  "byTopic": {
    "user.get.byId": 30,
    "user.get.all": 20,
    "cart.get.byId": 25,
    "cart.get.all": 15,
    "order.get.byId": 35,
    "order.get.all": 25
  },
  "reprocessed": 20,
  "notReprocessed": 130
}
```

**Ví dụ:**
```bash
curl http://localhost:3001/api/dlq/statistics/summary
```

---

## 📊 Use Cases

### **1. Xem Tất Cả DLQ Messages Chưa Xử Lý**

```bash
curl "http://localhost:3001/api/dlq?reprocessed=false&page=1&limit=50"
```

### **2. Xem DLQ Messages Của Một Service Cụ Thể**

```bash
curl "http://localhost:3001/api/dlq?serviceName=order-service&reprocessed=false"
```

### **3. Xem DLQ Messages Của Một Topic Cụ Thể**

```bash
curl "http://localhost:3001/api/dlq?originalTopic=user.get.byId"
```

### **4. Reprocess Tất Cả Messages Chưa Xử Lý**

```bash
# 1. Lấy danh sách messages chưa reprocess
MESSAGES=$(curl -s "http://localhost:3001/api/dlq?reprocessed=false&limit=100" | jq -r '.messages[].id')

# 2. Reprocess từng message
for id in $MESSAGES; do
  curl -X POST "http://localhost:3001/api/dlq/$id/reprocess"
done
```

### **5. Xóa Tất Cả Messages Đã Reprocess**

```bash
# 1. Lấy danh sách messages đã reprocess
MESSAGES=$(curl -s "http://localhost:3001/api/dlq?reprocessed=true&limit=100" | jq -r '.messages[].id')

# 2. Xóa từng message
for id in $MESSAGES; do
  curl -X DELETE "http://localhost:3001/api/dlq/$id"
done
```

---

## 🔄 Flow Reprocess

```
1. GET /api/dlq → Xem danh sách messages
   ↓
2. GET /api/dlq/:id → Xem chi tiết message
   ↓
3. Fix data nếu cần (manual)
   ↓
4. POST /api/dlq/:id/reprocess → Gửi lại vào topic gốc
   ↓
5. Message được xử lý lại bởi consumer
   ↓
6. GET /api/dlq/:id → Kiểm tra trạng thái (reprocessed: true)
```

---

## 📝 Ví Dụ Thực Tế

### **Scenario 1: User Not Found**

```bash
# 1. Xem DLQ messages với lỗi "User not found"
curl "http://localhost:3001/api/dlq?originalTopic=user.get.byId&reprocessed=false"

# Response:
# {
#   "messages": [{
#     "id": "...",
#     "originalMessage": { "id": "invalid-user-id" },
#     "error": { "message": "User not found" },
#     ...
#   }]
# }

# 2. Fix: Tạo user với ID đó hoặc sửa message
# 3. Reprocess
curl -X POST "http://localhost:3001/api/dlq/{id}/reprocess"
```

### **Scenario 2: Database Connection Error**

```bash
# 1. Xem DLQ messages với connection errors
curl "http://localhost:3001/api/dlq?serviceName=cart-service&reprocessed=false"

# 2. Fix: Đảm bảo database đang chạy
# 3. Reprocess tất cả
curl -X POST "http://localhost:3001/api/dlq/{id}/reprocess"
```

---

## ⚠️ Lưu Ý

1. **Reprocess chỉ gửi lại message**: Không fix data tự động, cần fix manual trước
2. **Không thể reprocess 2 lần**: Message đã reprocess sẽ không thể reprocess lại
3. **Database connection**: DLQ messages được lưu trong database của User Service
4. **Performance**: Khi có nhiều messages, sử dụng pagination

---

## 🎯 Best Practices

1. **Review thường xuyên**: Kiểm tra DLQ messages định kỳ
2. **Fix root cause**: Không chỉ reprocess mà cần fix nguyên nhân
3. **Monitor statistics**: Theo dõi thống kê để phát hiện vấn đề
4. **Cleanup**: Xóa messages đã reprocess thành công sau một thời gian

---

## 📚 Tài Liệu Liên Quan

- `DLQ_IMPLEMENTATION.md` - Chi tiết implementation
- `KAFKA_DEAD_LETTER_QUEUE.md` - Khi nào DLQ xảy ra

