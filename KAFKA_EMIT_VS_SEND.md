# Sự Khác Biệt: `kafkaClient.emit()` vs `kafkaClient.send()`

## 📊 Tổng Quan

| Đặc điểm | `kafkaClient.emit()` | `kafkaClient.send()` |
|----------|---------------------|---------------------|
| **Pattern** | Fire-and-Forget (Event) | Request-Response |
| **Return Value** | `void` (không trả về gì) | `Observable<T>` (trả về response) |
| **Response** | ❌ Không có response | ✅ Có response |
| **Use Case** | Thông báo event, logging | Lấy dữ liệu, query |
| **Consumer Handler** | `@EventPattern()` | `@MessagePattern()` |
| **Blocking** | Không đợi | Đợi response |
| **Timeout** | Không cần | Cần timeout |

---

## 🔥 `kafkaClient.emit()` - Fire-and-Forget Pattern

### **Định nghĩa:**
- Gửi message và **không đợi response**
- Pattern: **Event-driven** (thông báo sự kiện)
- Tương tự như "broadcast" - gửi đi và quên

### **Signature:**
```typescript
emit(pattern: string, data: any): void
```

### **Đặc điểm:**
1. ✅ **Không blocking**: Gửi xong là xong, không đợi
2. ✅ **Nhiều consumers**: Nhiều service có thể lắng nghe cùng một event
3. ✅ **Decoupled**: Producer không cần biết ai đang lắng nghe
4. ❌ **Không có response**: Không biết event có được xử lý hay chưa

### **Ví dụ trong code:**

```22:30:services/product-service/kafka/kafka.producer.ts
  async publishProductCreated(product: any) {
    this.kafkaClient.emit('product.created', {
      id: product._id.toString(),
      name: product.name,
      description: product.description,
      price: product.price,
      stock: product.stock,
      category: product.category,
      createdAt: product.createdAt?.toISOString(),
    });
  }
```

**Consumer nhận event:**
```typescript
@Controller()
export class KafkaConsumerService {
  @EventPattern('product.created')  // ← Dùng @EventPattern
  async handleProductCreated(@Payload() data: any) {
    console.log('Received product.created event:', data);
    // Xử lý event, không cần trả về gì
  }
}
```

### **Flow hoạt động:**
```
Producer Service
    ↓ emit('product.created', data)
Kafka Broker
    ↓ (broadcast)
Consumer Service 1 → Xử lý event
Consumer Service 2 → Xử lý event
Consumer Service 3 → Xử lý event
    (Không có response về Producer)
```

---

## 📨 `kafkaClient.send()` - Request-Response Pattern

### **Định nghĩa:**
- Gửi message và **đợi response**
- Pattern: **Request-Response** (hỏi-đáp)
- Tương tự như RPC call - gửi request và nhận response

### **Signature:**
```typescript
send(pattern: string, data: any): Observable<T>
```

### **Đặc điểm:**
1. ✅ **Có response**: Trả về `Observable<T>`, có thể await
2. ✅ **Blocking**: Đợi response từ consumer
3. ✅ **One-to-one**: Thường chỉ có 1 consumer xử lý và trả về
4. ✅ **Timeout**: Có thể set timeout để tránh đợi vô hạn
5. ❌ **Slower**: Chậm hơn `emit` vì phải đợi response

### **Ví dụ trong code:**

```16:28:services/product-service/kafka/user-kafka.client.ts
  // Request user data via Kafka (request-response pattern)
  async getUserById(userId: string): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.kafkaClient.send('user.get.byId', { id: userId }).pipe(
          timeout(5000), // 5 seconds timeout
        ),
      );
      return response;
    } catch (error) {
      console.error('Error getting user via Kafka:', error);
      throw error;
    }
  }
```

**Consumer xử lý và trả về:**
```typescript
@Controller()
export class KafkaConsumerService {
  @MessagePattern('user.get.byId')  // ← Dùng @MessagePattern
  async getUserById(@Payload() data: { id: string }) {
    const user = await this.userService.findOne(data.id);
    // Return value sẽ được gửi lại như response
    return {
      success: true,
      data: { id: user._id.toString(), name: user.name, ... }
    };
  }
}
```

### **Flow hoạt động:**
```
Producer Service
    ↓ send('user.get.byId', { id: '123' })
Kafka Broker
    ↓ (request)
Consumer Service
    ↓ Xử lý request
    ↓ Return response
Kafka Broker
    ↓ (response)
Producer Service
    ↓ Nhận response
    ↓ firstValueFrom() resolve
```

---

## 🔍 So Sánh Chi Tiết

### **1. Return Type**

**`emit()`:**
```typescript
this.kafkaClient.emit('product.created', data);
// Return: void (không có gì)
```

**`send()`:**
```typescript
const response = await firstValueFrom(
  this.kafkaClient.send('user.get.byId', { id: userId })
);
// Return: Observable<T> → convert thành Promise → response
```

### **2. Consumer Handler**

**`emit()` → `@EventPattern()`:**
```typescript
@EventPattern('product.created')
async handleProductCreated(@Payload() data: any) {
  // Xử lý event, không return gì
  console.log('Product created:', data);
}
```

**`send()` → `@MessagePattern()`:**
```typescript
@MessagePattern('user.get.byId')
async getUserById(@Payload() data: { id: string }) {
  // Xử lý request và return response
  const user = await this.userService.findOne(data.id);
  return { success: true, data: user };  // ← Return value = response
}
```

### **3. Error Handling**

**`emit()`:**
```typescript
// Không có error handling vì không đợi response
this.kafkaClient.emit('product.created', data);
// Nếu có lỗi, không biết được
```

**`send()`:**
```typescript
try {
  const response = await firstValueFrom(
    this.kafkaClient.send('user.get.byId', { id: userId }).pipe(
      timeout(5000),
    ),
  );
} catch (error) {
  // Có thể catch error nếu timeout hoặc consumer throw error
  console.error('Error:', error);
}
```

### **4. Performance**

**`emit()`:**
- ⚡ **Nhanh hơn**: Không đợi response
- 📊 **Throughput cao**: Có thể gửi nhiều events nhanh chóng
- 💾 **Ít tài nguyên**: Không cần giữ connection đợi response

**`send()`:**
- 🐌 **Chậm hơn**: Phải đợi response
- 📊 **Throughput thấp**: Phải đợi từng request-response
- 💾 **Nhiều tài nguyên**: Cần giữ connection và memory cho response

---

## 🎯 Khi Nào Dùng `emit()`?

### **Use Cases:**
1. ✅ **Event Notifications**: Thông báo khi có sự kiện xảy ra
   - `user.created`, `product.updated`, `order.completed`
2. ✅ **Logging/Auditing**: Ghi log, audit trail
3. ✅ **Cache Invalidation**: Thông báo cache cần invalidate
4. ✅ **Async Processing**: Trigger background jobs
5. ✅ **Multi-consumer**: Nhiều services cần biết cùng một event

### **Ví dụ:**
```typescript
// User Service tạo user mới
async create(createUserDto: CreateUserDto) {
  const user = await this.userModel.create(createUserDto);
  
  // Thông báo event (không đợi response)
  this.kafkaClient.emit('user.created', {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
  });
  
  return user;  // Trả về ngay, không đợi consumers xử lý
}
```

**Nhiều services có thể lắng nghe:**
- Product Service: Cập nhật thống kê
- Notification Service: Gửi email chào mừng
- Analytics Service: Ghi log analytics
- Cache Service: Invalidate cache

---

## 🎯 Khi Nào Dùng `send()`?

### **Use Cases:**
1. ✅ **Data Query**: Lấy dữ liệu từ service khác
   - `getUserById`, `getAllUsers`, `getProductDetails`
2. ✅ **Synchronous Operations**: Cần kết quả ngay
3. ✅ **Validation**: Kiểm tra dữ liệu từ service khác
4. ✅ **Aggregation**: Tổng hợp dữ liệu từ nhiều services
5. ✅ **One-to-one Communication**: Chỉ cần 1 service trả lời

### **Ví dụ:**
```typescript
// Product Service cần lấy thông tin user
async getProductWithUser(productId: string) {
  const product = await this.productService.findOne(productId);
  
  // Request user data (đợi response)
  const userResponse = await firstValueFrom(
    this.kafkaClient.send('user.get.byId', { 
      id: product.userId 
    }).pipe(timeout(5000))
  );
  
  return {
    product,
    user: userResponse.data,  // Sử dụng response
  };
}
```

---

## 📝 Ví Dụ So Sánh Trong Code

### **Scenario 1: Tạo Product (Event)**

```typescript
// Product Service - Producer
async create(createProductDto: CreateProductDto) {
  const product = await this.productModel.create(createProductDto);
  
  // emit: Thông báo event, không đợi response
  this.kafkaClient.emit('product.created', {
    id: product._id.toString(),
    name: product.name,
  });
  
  return product;  // Trả về ngay
}

// User Service - Consumer
@EventPattern('product.created')
async handleProductCreated(@Payload() data: any) {
  console.log('New product:', data);
  // Không cần return gì
}
```

### **Scenario 2: Lấy User Data (Request-Response)**

```typescript
// Product Service - Producer
async getUserInfo(userId: string) {
  // send: Request và đợi response
  const response = await firstValueFrom(
    this.kafkaClient.send('user.get.byId', { id: userId })
      .pipe(timeout(5000))
  );
  
  return response.data;  // Sử dụng response
}

// User Service - Consumer
@MessagePattern('user.get.byId')
async getUserById(@Payload() data: { id: string }) {
  const user = await this.userService.findOne(data.id);
  
  // Return value = response cho producer
  return {
    success: true,
    data: { id: user._id.toString(), name: user.name }
  };
}
```

---

## ⚠️ Lưu Ý Quan Trọng

### **1. Không thể dùng `emit()` để lấy dữ liệu:**
```typescript
// ❌ SAI - emit không trả về response
this.kafkaClient.emit('user.get.byId', { id: userId });
// Không có cách nào nhận được user data
```

### **2. Không nên dùng `send()` cho events:**
```typescript
// ⚠️ KHÔNG TỐI ƯU - send chậm hơn emit
const response = await firstValueFrom(
  this.kafkaClient.send('product.created', productData)
);
// Phải đợi response mặc dù không cần
```

### **3. Timeout cho `send()`:**
```typescript
// ✅ LUÔN set timeout cho send()
const response = await firstValueFrom(
  this.kafkaClient.send('user.get.byId', { id: userId })
    .pipe(timeout(5000))  // Tránh đợi vô hạn
);
```

### **4. Error Handling:**
```typescript
// ✅ Luôn wrap send() trong try-catch
try {
  const response = await firstValueFrom(
    this.kafkaClient.send('user.get.byId', { id: userId })
      .pipe(timeout(5000))
  );
} catch (error) {
  // Handle timeout hoặc consumer error
  console.error('Kafka request failed:', error);
}
```

---

## 🔄 Tóm Tắt

| | `emit()` | `send()` |
|---|---|---|
| **Mục đích** | Thông báo event | Lấy dữ liệu |
| **Response** | Không có | Có |
| **Handler** | `@EventPattern()` | `@MessagePattern()` |
| **Return** | `void` | `Observable<T>` |
| **Timeout** | Không cần | Cần |
| **Performance** | Nhanh | Chậm hơn |
| **Use Case** | Event-driven | Request-response |

**Quy tắc vàng:**
- 🎯 **Cần response?** → Dùng `send()` + `@MessagePattern()`
- 🎯 **Chỉ thông báo?** → Dùng `emit()` + `@EventPattern()`

