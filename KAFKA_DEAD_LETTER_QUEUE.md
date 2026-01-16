# Kafka Dead Letter Queue (DLQ) - Khi Nào Xảy Ra?

## 📋 Tổng Quan

**Dead Letter Queue (DLQ)** là một cơ chế để lưu trữ các messages **không thể xử lý được** sau nhiều lần retry. Đây là pattern quan trọng trong event-driven architecture để đảm bảo không mất dữ liệu.

---

## 🚨 Khi Nào Dead Letter Queue Xảy Ra?

### **1. Message Processing Failures (Lỗi Xử Lý)**

#### **a) Business Logic Errors**
```typescript
@MessagePattern('order.process')
async processOrder(@Payload() data: { orderId: string }) {
  const order = await this.orderService.findOne(data.orderId);
  
  if (!order) {
    // ❌ Lỗi: Order không tồn tại
    throw new Error('Order not found');
  }
  
  if (order.status === 'cancelled') {
    // ❌ Lỗi: Order đã bị hủy, không thể xử lý
    throw new Error('Order is cancelled');
  }
  
  // Xử lý order...
}
```

**Khi nào xảy ra:**
- Order không tồn tại
- Order đã bị hủy
- Validation failed
- Business rule violation

---

#### **b) Data Format Errors**
```typescript
@MessagePattern('user.create')
async createUser(@Payload() data: any) {
  // ❌ Lỗi: Data không đúng format
  if (!data.email || !data.name) {
    throw new Error('Invalid data format');
  }
  
  // ❌ Lỗi: Email không hợp lệ
  if (!isValidEmail(data.email)) {
    throw new Error('Invalid email format');
  }
  
  // Xử lý...
}
```

**Khi nào xảy ra:**
- Missing required fields
- Invalid data types
- Malformed JSON
- Schema validation failed

---

### **2. External Service Failures (Lỗi Service Bên Ngoài)**

#### **a) Database Connection Errors**
```typescript
@MessagePattern('cart.update')
async updateCart(@Payload() data: any) {
  try {
    // ❌ Lỗi: MongoDB connection lost
    const cart = await this.cartModel.findById(data.id);
    // ...
  } catch (error) {
    // MongoDB connection timeout, network error
    throw error;
  }
}
```

**Khi nào xảy ra:**
- Database connection timeout
- Database unavailable
- Network issues
- Connection pool exhausted

---

#### **b) External API Failures**
```typescript
@MessagePattern('payment.process')
async processPayment(@Payload() data: any) {
  try {
    // ❌ Lỗi: Payment gateway không phản hồi
    const result = await this.paymentGateway.charge(data.amount);
  } catch (error) {
    // Payment service down, timeout, 500 error
    throw error;
  }
}
```

**Khi nào xảy ra:**
- External API timeout
- External service down
- Rate limiting
- Authentication failed

---

### **3. Resource Exhaustion (Hết Tài Nguyên)**

#### **a) Memory Issues**
```typescript
@MessagePattern('data.process')
async processLargeData(@Payload() data: any) {
  // ❌ Lỗi: Message quá lớn, out of memory
  const largeArray = new Array(10000000).fill(data);
  // Process...
}
```

**Khi nào xảy ra:**
- Message quá lớn
- Out of memory
- Stack overflow
- Memory leak

---

#### **b) CPU Overload**
```typescript
@MessagePattern('heavy.computation')
async heavyComputation(@Payload() data: any) {
  // ❌ Lỗi: Xử lý quá lâu, timeout
  for (let i = 0; i < 1000000000; i++) {
    // Heavy computation...
  }
}
```

**Khi nào xảy ra:**
- CPU intensive operations
- Infinite loops
- Deadlock
- Resource contention

---

### **4. Message Corruption (Message Bị Hỏng)**

```typescript
@MessagePattern('user.update')
async updateUser(@Payload() data: any) {
  // ❌ Lỗi: Message bị corrupt, không parse được
  try {
    const user = JSON.parse(data); // ❌ Invalid JSON
  } catch (error) {
    throw new Error('Message corruption');
  }
}
```

**Khi nào xảy ra:**
- Invalid JSON format
- Encoding issues
- Message truncated
- Serialization errors

---

### **5. Retry Exhaustion (Hết Số Lần Retry)**

```typescript
// Consumer config
consumer: {
  groupId: 'order-service-consumer',
  maxRetries: 3, // Retry 3 lần
  retryDelay: 1000, // 1 second
}

@MessagePattern('order.process')
async processOrder(@Payload() data: any) {
  // ❌ Lỗi: Sau 3 lần retry vẫn fail
  throw new Error('Processing failed');
  // → Message sẽ được gửi vào DLQ
}
```

**Khi nào xảy ra:**
- Đã retry hết số lần cho phép
- Lỗi persistent (không thể fix)
- Temporary issue kéo dài

---

## 🔄 Flow: Message → Retry → DLQ

```
1. Message đến Consumer
   ↓
2. Processing failed
   ↓
3. Retry lần 1 → Fail
   ↓
4. Retry lần 2 → Fail
   ↓
5. Retry lần 3 → Fail
   ↓
6. Gửi vào Dead Letter Queue
   ↓
7. Manual review / Fix / Reprocess
```

---

## 💻 Implementation trong NestJS Kafka

### **1. Cấu hình Retry và DLQ**

```typescript
// services/order-service/main.ts
app.connectMicroservice<MicroserviceOptions>({
  transport: Transport.KAFKA,
  options: {
    client: {
      clientId: 'order-service',
      brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
    },
    consumer: {
      groupId: 'order-service-consumer',
      maxRetries: 3, // Số lần retry
      retryDelay: 1000, // Delay giữa các retry (ms)
      allowAutoTopicCreation: true,
    },
    // Dead Letter Queue configuration
    subscribe: {
      fromBeginning: false,
    },
  },
});
```

---

### **2. Dead Letter Queue Handler**

```typescript
// services/order-service/kafka/dlq.handler.ts
import { Injectable, Logger } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';

@Injectable()
export class DeadLetterQueueHandler {
  private readonly logger = new Logger(DeadLetterQueueHandler.name);

  constructor(
    @Inject('KAFKA_PRODUCER') private kafkaClient: ClientKafka,
  ) {}

  async sendToDLQ(topic: string, message: any, error: Error) {
    const dlqTopic = `${topic}-dlq`; // Ví dụ: order.process-dlq
    
    this.logger.error(`Sending message to DLQ: ${dlqTopic}`, {
      originalTopic: topic,
      message,
      error: error.message,
      timestamp: new Date().toISOString(),
    });

    await this.kafkaClient.emit(dlqTopic, {
      originalTopic: topic,
      originalMessage: message,
      error: {
        message: error.message,
        stack: error.stack,
      },
      failedAt: new Date().toISOString(),
      retryCount: message.retryCount || 0,
    });
  }
}
```

---

### **3. Consumer với Error Handling và DLQ**

```typescript
// services/order-service/kafka/kafka.consumer.ts
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload, Ctx, KafkaContext } from '@nestjs/microservices';
import { OrderService } from '../order.service';
import { DeadLetterQueueHandler } from './dlq.handler';

@Controller()
export class KafkaConsumerService {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private readonly maxRetries = 3;

  constructor(
    private readonly orderService: OrderService,
    private readonly dlqHandler: DeadLetterQueueHandler,
  ) {}

  @MessagePattern('order.process')
  async processOrder(
    @Payload() data: { orderId: string; retryCount?: number },
    @Ctx() context: KafkaContext,
  ) {
    const retryCount = data.retryCount || 0;

    try {
      this.logger.log(`Processing order: ${data.orderId}, retry: ${retryCount}`);

      // Business logic
      const order = await this.orderService.findOne(data.orderId);
      if (!order) {
        throw new Error('Order not found');
      }

      if (order.status === 'cancelled') {
        throw new Error('Order is cancelled');
      }

      // Process order...
      await this.orderService.updateStatus(data.orderId, { status: 'processing' });

      this.logger.log(`Order processed successfully: ${data.orderId}`);
      return { success: true, orderId: data.orderId };

    } catch (error) {
      this.logger.error(`Error processing order: ${data.orderId}`, error);

      // Nếu đã retry hết số lần → Gửi vào DLQ
      if (retryCount >= this.maxRetries) {
        await this.dlqHandler.sendToDLQ('order.process', data, error);
        return {
          success: false,
          message: 'Max retries exceeded, sent to DLQ',
        };
      }

      // Nếu chưa hết retry → Throw error để retry
      throw error;
    }
  }
}
```

---

### **4. DLQ Consumer (Để Review và Reprocess)**

```typescript
// services/order-service/kafka/dlq.consumer.ts
import { Controller, Logger } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';

@Controller()
export class DeadLetterQueueConsumer {
  private readonly logger = new Logger(DeadLetterQueueConsumer.name);

  @EventPattern('order.process-dlq')
  async handleDLQMessage(@Payload() data: any) {
    this.logger.warn('Received message from DLQ:', {
      originalTopic: data.originalTopic,
      originalMessage: data.originalMessage,
      error: data.error,
      failedAt: data.failedAt,
      retryCount: data.retryCount,
    });

    // Options:
    // 1. Log để admin review
    // 2. Send notification (email, Slack, etc.)
    // 3. Store vào database để analyze
    // 4. Manual reprocess nếu có thể fix

    // Ví dụ: Lưu vào database để review
    await this.saveDLQMessage(data);
  }

  private async saveDLQMessage(data: any) {
    // Save to database for manual review
    // ...
  }
}
```

---

## 📊 Các Trường Hợp Cụ Thể

### **Case 1: Order Processing Failed**

```typescript
// Scenario: Order không tồn tại
@MessagePattern('order.process')
async processOrder(@Payload() data: { orderId: string }) {
  const order = await this.orderService.findOne(data.orderId);
  
  if (!order) {
    // ❌ Lỗi → Retry → DLQ
    throw new Error('Order not found');
  }
}
```

**Nguyên nhân:**
- Order đã bị xóa
- Race condition (order chưa được tạo)
- Data inconsistency

---

### **Case 2: Payment Gateway Timeout**

```typescript
// Scenario: Payment gateway không phản hồi
@MessagePattern('payment.process')
async processPayment(@Payload() data: any) {
  try {
    const result = await this.paymentGateway.charge(data.amount);
  } catch (error) {
    // ❌ Timeout → Retry → DLQ
    if (error.code === 'ETIMEDOUT') {
      throw error;
    }
  }
}
```

**Nguyên nhân:**
- External service down
- Network issues
- Rate limiting

---

### **Case 3: Database Connection Lost**

```typescript
// Scenario: MongoDB connection timeout
@MessagePattern('cart.update')
async updateCart(@Payload() data: any) {
  try {
    const cart = await this.cartModel.findById(data.id);
  } catch (error) {
    // ❌ Connection error → Retry → DLQ
    if (error.name === 'MongooseServerSelectionError') {
      throw error;
    }
  }
}
```

**Nguyên nhân:**
- Database server down
- Network partition
- Connection pool exhausted

---

### **Case 4: Invalid Message Format**

```typescript
// Scenario: Message không đúng format
@MessagePattern('user.create')
async createUser(@Payload() data: any) {
  // ❌ Missing required field → DLQ ngay (không retry)
  if (!data.email) {
    throw new Error('Email is required');
  }
  
  // ❌ Invalid email format → DLQ ngay
  if (!isValidEmail(data.email)) {
    throw new Error('Invalid email format');
  }
}
```

**Nguyên nhân:**
- Producer gửi sai format
- Schema evolution issues
- Data corruption

---

## 🛡️ Best Practices

### **1. Phân Loại Lỗi**

```typescript
enum ErrorType {
  RETRYABLE = 'RETRYABLE',      // Có thể retry (temporary)
  NON_RETRYABLE = 'NON_RETRYABLE', // Không retry (permanent)
}

async processMessage(data: any) {
  try {
    // Process...
  } catch (error) {
    const errorType = this.classifyError(error);
    
    if (errorType === ErrorType.NON_RETRYABLE) {
      // Gửi vào DLQ ngay, không retry
      await this.dlqHandler.sendToDLQ('topic', data, error);
      return;
    }
    
    // Retry nếu là temporary error
    throw error;
  }
}

private classifyError(error: Error): ErrorType {
  // Permanent errors (không retry)
  if (error.message.includes('not found') ||
      error.message.includes('invalid') ||
      error.message.includes('validation failed')) {
    return ErrorType.NON_RETRYABLE;
  }
  
  // Temporary errors (có thể retry)
  if (error.message.includes('timeout') ||
      error.message.includes('connection') ||
      error.message.includes('unavailable')) {
    return ErrorType.RETRYABLE;
  }
  
  return ErrorType.RETRYABLE; // Default: retry
}
```

---

### **2. Exponential Backoff**

```typescript
async processWithBackoff(data: any, retryCount: number) {
  const delay = Math.min(1000 * Math.pow(2, retryCount), 30000); // Max 30s
  await new Promise(resolve => setTimeout(resolve, delay));
  
  // Retry...
}
```

---

### **3. DLQ Monitoring**

```typescript
@EventPattern('order.process-dlq')
async handleDLQMessage(@Payload() data: any) {
  // 1. Log
  this.logger.error('DLQ Message:', data);
  
  // 2. Send alert
  await this.sendAlert({
    type: 'DLQ',
    topic: data.originalTopic,
    error: data.error.message,
  });
  
  // 3. Store for analysis
  await this.dlqRepository.save({
    originalTopic: data.originalTopic,
    message: data.originalMessage,
    error: data.error,
    failedAt: data.failedAt,
  });
}
```

---

### **4. Manual Reprocess**

```typescript
@Post('dlq/reprocess/:id')
async reprocessDLQMessage(@Param('id') id: string) {
  const dlqMessage = await this.dlqRepository.findById(id);
  
  // Fix data nếu cần
  const fixedMessage = this.fixMessage(dlqMessage.originalMessage);
  
  // Gửi lại vào topic gốc
  await this.kafkaClient.emit(dlqMessage.originalTopic, fixedMessage);
  
  // Mark as reprocessed
  await this.dlqRepository.update(id, { reprocessed: true });
}
```

---

## 📈 Monitoring và Alerting

### **Metrics cần theo dõi:**

1. **DLQ Message Count**: Số lượng messages trong DLQ
2. **DLQ Rate**: Tỷ lệ messages vào DLQ
3. **Retry Count**: Số lần retry trung bình
4. **Error Types**: Phân loại lỗi phổ biến
5. **Processing Time**: Thời gian xử lý

### **Alerts:**

- DLQ message count > threshold
- DLQ rate tăng đột biến
- Specific error types xuất hiện nhiều

---

## ⚠️ Lưu Ý Quan Trọng

1. **DLQ không phải là giải pháp**: Chỉ là cơ chế để không mất dữ liệu
2. **Cần review thường xuyên**: DLQ messages cần được xem xét và fix
3. **Phân loại lỗi**: Không phải lỗi nào cũng cần retry
4. **Set timeout hợp lý**: Tránh retry quá nhiều lần
5. **Monitor DLQ size**: Tránh DLQ quá lớn

---

## 🎯 Tóm Tắt

**Dead Letter Queue xảy ra khi:**

1. ✅ **Message processing failed** sau nhiều lần retry
2. ✅ **Business logic errors** (validation, not found, etc.)
3. ✅ **External service failures** (timeout, unavailable)
4. ✅ **Resource exhaustion** (memory, CPU, connection)
5. ✅ **Message corruption** (invalid format, encoding)
6. ✅ **Retry exhaustion** (đã retry hết số lần)

**Best Practices:**

- Phân loại lỗi (retryable vs non-retryable)
- Set retry limit hợp lý
- Monitor DLQ thường xuyên
- Implement alerting
- Có cơ chế reprocess

