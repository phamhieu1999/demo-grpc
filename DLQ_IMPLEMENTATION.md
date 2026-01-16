# Dead Letter Queue Implementation Guide

## 📋 Tổng Quan

Đã implement Dead Letter Queue (DLQ) cho tất cả services trong hệ thống. DLQ giúp:
- Không mất dữ liệu khi message processing failed
- Retry logic với error classification
- Monitoring và alerting
- Manual reprocess capability

---

## 🏗️ Kiến Trúc

```
Message → Consumer → Processing Failed
    ↓
Retry (max 3 lần)
    ↓
Still Failed?
    ↓
Error Classification
    ├─ Non-Retryable → DLQ ngay
    └─ Retryable → Retry → DLQ (nếu hết retry)
    ↓
DLQ Topic: {original-topic}-dlq
    ↓
DLQ Consumer → Log / Alert / Store
```

---

## 📁 Cấu Trúc Files

### **Shared Components**

```
services/shared/kafka/
├── dlq.handler.ts      # DLQ handler service
└── dlq.consumer.ts     # DLQ consumer để xử lý DLQ messages
```

### **Service-Specific**

Mỗi service có:
- `kafka/kafka.consumer.ts` - Updated với DLQ integration
- `kafka/kafka.producer.ts` - Không thay đổi
- Module updated để include DLQ handlers

---

## 🔧 Components

### **1. DeadLetterQueueHandler**

**File:** `services/shared/kafka/dlq.handler.ts`

**Chức năng:**
- Gửi message vào DLQ topic
- Phân loại lỗi (Retryable vs Non-Retryable)
- Error handling và fallback logging

**Methods:**
- `sendToDLQ()`: Gửi message vào DLQ
- `classifyError()`: Phân loại lỗi
- `fallbackLog()`: Log nếu không thể gửi vào DLQ

---

### **2. DeadLetterQueueConsumer**

**File:** `services/shared/kafka/dlq.consumer.ts`

**Chức năng:**
- Lắng nghe tất cả DLQ topics
- Xử lý DLQ messages (log, alert, store)
- Metrics tracking

**Event Patterns:**
- `user.get.byId-dlq`
- `user.get.all-dlq`
- `cart.get.byId-dlq`
- `cart.get.all-dlq`
- `order.get.byId-dlq`
- `order.get.all-dlq`

---

## 🔄 Flow Hoạt Động

### **Example: User Service**

```typescript
@MessagePattern('user.get.byId')
async getUserById(@Payload() data: { id: string; retryCount?: number }) {
  const retryCount = data.retryCount || 0;

  try {
    // Business logic
    const user = await this.userService.findOne(data.id);
    if (!user) {
      const error = new Error('User not found');
      const errorType = this.dlqHandler.classifyError(error);

      // Non-retryable → DLQ ngay
      if (errorType === 'NON_RETRYABLE') {
        await this.dlqHandler.sendToDLQ('user.get.byId', data, error, retryCount, 'user-service');
        return { success: false, message: 'User not found' };
      }

      throw error; // Retry
    }

    return { success: true, data: user };
  } catch (error) {
    // Đã retry hết → DLQ
    if (retryCount >= this.maxRetries) {
      await this.dlqHandler.sendToDLQ('user.get.byId', data, error, retryCount, 'user-service');
      return { success: false, message: 'Max retries exceeded' };
    }

    throw error; // Retry
  }
}
```

---

## 📊 Error Classification

### **Non-Retryable Errors** (Gửi DLQ ngay)

- `not found`
- `invalid`
- `validation failed`
- `unauthorized`
- `forbidden`
- `bad request`
- `malformed`
- `corrupt`

### **Retryable Errors** (Retry trước)

- `timeout`
- `connection`
- `unavailable`
- `network`
- `econnrefused`
- `etimedout`
- `econnreset`
- `server selection`

---

## ⚙️ Configuration

### **Retry Settings**

Mỗi service có:
```typescript
private readonly maxRetries = 3; // Số lần retry tối đa
private readonly serviceName = 'user-service'; // Tên service
```

### **Kafka Consumer Config**

```typescript
consumer: {
  groupId: 'user-service-consumer',
  maxRetries: 3, // Kafka-level retry
  retryDelay: 1000, // 1 second
}
```

---

## 📝 DLQ Message Format

```typescript
interface DLQMessage {
  originalTopic: string;        // Topic gốc
  originalMessage: any;         // Message gốc
  error: {
    message: string;            // Error message
    stack?: string;             // Stack trace
    name?: string;              // Error name
  };
  failedAt: string;            // ISO timestamp
  retryCount: number;          // Số lần đã retry
  serviceName: string;         // Tên service
}
```

---

## 🎯 Usage Examples

### **1. Non-Retryable Error**

```typescript
// User không tồn tại → DLQ ngay
const user = await this.userService.findOne(userId);
if (!user) {
  const error = new Error('User not found');
  // classifyError() → NON_RETRYABLE
  await this.dlqHandler.sendToDLQ('user.get.byId', data, error, 0, 'user-service');
}
```

### **2. Retryable Error**

```typescript
// Database connection timeout → Retry 3 lần → DLQ
try {
  const user = await this.userService.findOne(userId);
} catch (error) {
  // classifyError() → RETRYABLE
  if (retryCount >= 3) {
    await this.dlqHandler.sendToDLQ('user.get.byId', data, error, 3, 'user-service');
  }
  throw error; // Retry
}
```

---

## 📈 Monitoring

### **DLQ Consumer Logs**

```typescript
@EventPattern('user.get.byId-dlq')
async handleUserDLQ(@Payload() data: DLQMessage) {
  this.logger.warn('📦 Received message from DLQ:', {
    originalTopic: data.originalTopic,
    serviceName: data.serviceName,
    error: data.error.message,
    retryCount: data.retryCount,
    failedAt: data.failedAt,
  });
}
```

### **Metrics to Track**

1. **DLQ Message Count**: Số lượng messages trong DLQ
2. **DLQ Rate**: Tỷ lệ messages vào DLQ
3. **Error Types**: Phân loại lỗi phổ biến
4. **Retry Count**: Số lần retry trung bình
5. **Service-specific**: DLQ messages theo service

---

## 🔍 Testing

### **Test DLQ với Non-Retryable Error**

```bash
# Gọi API với userId không tồn tại
curl http://localhost:3002/api/products/users/invalid-user-id

# Kiểm tra logs
# → Message sẽ vào DLQ ngay (không retry)
```

### **Test DLQ với Retryable Error**

```bash
# Tạm thời tắt MongoDB
docker stop mongodb

# Gọi API
curl http://localhost:3002/api/products/users/{userId}

# Kiểm tra logs
# → Retry 3 lần → DLQ
```

---

## 🛠️ Manual Reprocess (Future Enhancement)

Có thể thêm API để reprocess DLQ messages:

```typescript
@Post('dlq/reprocess/:id')
async reprocessDLQMessage(@Param('id') id: string) {
  const dlqMessage = await this.dlqRepository.findById(id);
  
  // Fix data nếu cần
  const fixedMessage = this.fixMessage(dlqMessage.originalMessage);
  
  // Gửi lại vào topic gốc
  await this.kafkaClient.emit(dlqMessage.originalTopic, fixedMessage);
  
  return { success: true };
}
```

---

## ⚠️ Best Practices

1. **Phân loại lỗi đúng**: Non-retryable → DLQ ngay, Retryable → Retry trước
2. **Set retry limit hợp lý**: Thường 3-5 lần
3. **Monitor DLQ thường xuyên**: Đảm bảo không tích tụ quá nhiều
4. **Alert khi DLQ tăng**: Cảnh báo khi có vấn đề
5. **Review và fix**: Xem xét DLQ messages và fix root cause

---

## 📚 Tài Liệu Liên Quan

- `KAFKA_DEAD_LETTER_QUEUE.md` - Chi tiết về DLQ patterns và use cases
- `KAFKA_EMIT_VS_SEND.md` - Kafka communication patterns

---

## ✅ Checklist

- [x] DLQ Handler service
- [x] DLQ Consumer service
- [x] Error classification logic
- [x] Integration vào User Service
- [x] Integration vào Cart Service
- [x] Integration vào Order Service
- [x] Module updates
- [ ] DLQ Database storage (optional)
- [ ] Alerting system (optional)
- [ ] Reprocess API (optional)

