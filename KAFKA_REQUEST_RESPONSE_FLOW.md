# Luồng Chi Tiết: Kafka Request-Response Pattern

## Đoạn Code Cần Phân Tích

```29:50:services/user-service/kafka/kafka.consumer.ts
  // Request-Response: Get user by ID via Kafka
  @MessagePattern('user.get.byId')
  async getUserById(@Payload() data: { id: string }) {
    console.log('📨 [User Service] Received Kafka request: user.get.byId', data);
    const user: any = await this.userService.findOne(data.id);
    if (!user) {
      return {
        success: false,
        message: 'User not found',
      };
    }
    return {
      success: true,
      data: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        age: user.age,
        createdAt: user.createdAt?.toISOString(),
        updatedAt: user.updatedAt?.toISOString(),
      },
    };
  }
```

---

## 📋 Tổng Quan Luồng Hoạt Động

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. Client (REST API)                                            │
│    GET /api/products/users/{userId}                             │
└──────────────────┬──────────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│ 2. Product Service REST Controller                              │
│    ProductRestController.getUserByIdViaKafka()                  │
└──────────────────┬──────────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│ 3. UserKafkaClientService (Product Service)                     │
│    getUserById(userId)                                          │
│    kafkaClient.send('user.get.byId', { id: userId })           │
└──────────────────┬──────────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│ 4. Kafka Broker                                                 │
│    Topic: "user.get.byId"                                       │
│    Message: { id: "userId123" }                                │
└──────────────────┬──────────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│ 5. User Service Kafka Consumer                                  │
│    @MessagePattern('user.get.byId')                             │
│    getUserById(@Payload() data: { id: string })                │
└──────────────────┬──────────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│ 6. UserService.findOne(data.id)                                │
│    Query MongoDB để lấy user                                    │
└──────────────────┬──────────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│ 7. Response được trả về qua Kafka                              │
│    { success: true, data: { id, name, email, ... } }           │
└──────────────────┬──────────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│ 8. Product Service nhận response                                │
│    firstValueFrom() nhận được response                          │
└──────────────────┬──────────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────────┐
│ 9. REST Controller trả về cho Client                            │
│    { user: {...}, method: 'Kafka' }                             │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔍 Phân Tích Từng Bước Chi Tiết

### **Bước 1: Decorator `@MessagePattern('user.get.byId')`**

```typescript
@MessagePattern('user.get.byId')
```

**Chức năng:**
- Đăng ký handler cho Kafka message pattern `'user.get.byId'`
- Khi Kafka broker nhận được message với pattern này, NestJS sẽ tự động gọi method `getUserById()`
- Khác với `@EventPattern` (fire-and-forget), `@MessagePattern` hỗ trợ **request-response pattern**

**Cơ chế hoạt động:**
1. NestJS Kafka microservice listener đang lắng nghe trên Kafka broker
2. Khi có message với topic/pattern `'user.get.byId'`, NestJS routing sẽ match và gọi method này
3. Return value của method sẽ được tự động gửi lại qua Kafka như response

---

### **Bước 2: Method Signature**

```typescript
async getUserById(@Payload() data: { id: string })
```

**Giải thích:**
- `async`: Method bất đồng bộ, có thể dùng `await`
- `@Payload()`: Decorator để extract payload từ Kafka message
- `data: { id: string }`: TypeScript type cho payload, đảm bảo có field `id`

**Payload Structure:**
```json
{
  "id": "507f1f77bcf86cd799439011"
}
```

---

### **Bước 3: Logging Request**

```typescript
console.log('📨 [User Service] Received Kafka request: user.get.byId', data);
```

**Mục đích:**
- Debug và monitoring
- Theo dõi các request đến User Service qua Kafka
- Log format: `📨 [User Service] Received Kafka request: user.get.byId { id: '...' }`

---

### **Bước 4: Gọi UserService.findOne()**

```typescript
const user: any = await this.userService.findOne(data.id);
```

**Luồng thực thi:**

1. **Dependency Injection:**
   - `this.userService` được inject qua constructor: `constructor(private readonly userService: UserService)`
   - `UserService` được khai báo trong `UserModule` providers

2. **UserService.findOne() Implementation:**
   ```typescript
   async findOne(id: string): Promise<User | null> {
     return this.userModel.findById(id).exec();
   }
   ```

3. **MongoDB Query:**
   - `this.userModel`: Mongoose model cho User collection
   - `findById(id)`: Tìm document theo MongoDB ObjectId
   - `.exec()`: Execute query và trả về Promise

4. **Kết quả:**
   - Nếu tìm thấy: Trả về `UserDocument` object
   - Nếu không tìm thấy: Trả về `null`

---

### **Bước 5: Xử Lý Trường Hợp User Không Tồn Tại**

```typescript
if (!user) {
  return {
    success: false,
    message: 'User not found',
  };
}
```

**Logic:**
- Kiểm tra nếu `user` là `null` hoặc `undefined`
- Trả về response với format chuẩn:
  ```json
  {
    "success": false,
    "message": "User not found"
  }
  ```
- Response này sẽ được gửi lại qua Kafka cho Product Service

---

### **Bước 6: Transform và Trả Về User Data**

```typescript
return {
  success: true,
  data: {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    age: user.age,
    createdAt: user.createdAt?.toISOString(),
    updatedAt: user.updatedAt?.toISOString(),
  },
};
```

**Chi tiết từng field:**

1. **`success: true`**
   - Flag để client biết request thành công

2. **`id: user._id.toString()`**
   - `user._id`: MongoDB ObjectId (kiểu `ObjectId`)
   - `.toString()`: Convert sang string để JSON serialization

3. **`name: user.name`**
   - Copy trực tiếp từ MongoDB document

4. **`email: user.email`**
   - Copy trực tiếp từ MongoDB document

5. **`age: user.age`**
   - Copy trực tiếp từ MongoDB document

6. **`createdAt: user.createdAt?.toISOString()`**
   - `user.createdAt`: MongoDB Date object
   - `?.`: Optional chaining (nếu `createdAt` là `null/undefined` thì không gọi `toISOString()`)
   - `.toISOString()`: Convert Date sang ISO 8601 string format (ví dụ: `"2024-01-15T10:30:00.000Z"`)

7. **`updatedAt: user.updatedAt?.toISOString()`**
   - Tương tự như `createdAt`

**Lý do transform:**
- MongoDB ObjectId và Date không thể serialize trực tiếp qua JSON
- Cần convert sang string để truyền qua Kafka message
- Đảm bảo format nhất quán cho client

---

## 🔄 Luồng Response Ngược Lại

Sau khi method `getUserById()` return, NestJS sẽ:

1. **Serialize response:**
   ```typescript
   // Return value được serialize thành JSON
   JSON.stringify({
     success: true,
     data: { id: "...", name: "...", ... }
   })
   ```

2. **Gửi qua Kafka:**
   - NestJS tự động tạo response topic (thường là reply topic)
   - Gửi message về cho Product Service

3. **Product Service nhận response:**
   ```typescript
   // Trong UserKafkaClientService.getUserById()
   const response = await firstValueFrom(
     this.kafkaClient.send('user.get.byId', { id: userId }).pipe(
       timeout(5000),
     ),
   );
   // response = { success: true, data: {...} }
   ```

---

## 📊 So Sánh với Event Pattern

| Aspect | `@MessagePattern` (Request-Response) | `@EventPattern` (Fire-and-Forget) |
|--------|--------------------------------------|-----------------------------------|
| **Response** | ✅ Có response | ❌ Không có response |
| **Use Case** | Lấy dữ liệu, query | Thông báo event, logging |
| **Blocking** | Client đợi response | Không đợi |
| **Example** | `getUserById()`, `getAllUsers()` | `user.created`, `product.updated` |

---

## 🎯 Ví Dụ Thực Tế

### **Scenario: Product Service cần lấy thông tin user**

```typescript
// 1. Client gọi REST API
GET http://localhost:3002/api/products/users/507f1f77bcf86cd799439011

// 2. ProductRestController.getUserByIdViaKafka()
const userResponse = await this.userKafkaClient.getUserById(userId);

// 3. UserKafkaClientService gửi qua Kafka
kafkaClient.send('user.get.byId', { id: userId })

// 4. Kafka message được gửi đến User Service
// Topic: "user.get.byId"
// Payload: { "id": "507f1f77bcf86cd799439011" }

// 5. User Service KafkaConsumer nhận message
@MessagePattern('user.get.byId')
async getUserById(@Payload() data: { id: string }) {
  // data = { id: "507f1f77bcf86cd799439011" }
  const user = await this.userService.findOne(data.id);
  // user = { _id: ObjectId("..."), name: "John", email: "...", ... }
  
  return {
    success: true,
    data: {
      id: user._id.toString(), // "507f1f77bcf86cd799439011"
      name: user.name,         // "John Doe"
      email: user.email,       // "john@example.com"
      age: user.age,           // 30
      createdAt: user.createdAt.toISOString(), // "2024-01-15T10:30:00.000Z"
      updatedAt: user.updatedAt.toISOString(), // "2024-01-15T10:30:00.000Z"
    }
  };
}

// 6. Response được gửi lại qua Kafka
// Response: { success: true, data: {...} }

// 7. Product Service nhận response
// userResponse = { success: true, data: {...} }

// 8. REST Controller trả về cho client
return {
  user: userResponse.data,
  method: 'Kafka'
};
```

---

## ⚠️ Lưu Ý Quan Trọng

1. **Timeout:**
   - Product Service có timeout 5 giây
   - Nếu User Service không response trong 5 giây → throw error

2. **Error Handling:**
   - Nếu user không tồn tại → trả về `{ success: false, message: 'User not found' }`
   - Nếu có lỗi trong quá trình query → throw exception, NestJS sẽ gửi error response

3. **Type Safety:**
   - Sử dụng `user: any` vì Mongoose document có nhiều fields động
   - Có thể tạo DTO để type-safe hơn

4. **Performance:**
   - Kafka request-response có overhead hơn gRPC
   - Phù hợp cho async communication, không phù hợp cho real-time high-frequency calls

---

## 🔧 Cải Thiện Có Thể

1. **Thêm DTO cho Response:**
   ```typescript
   interface GetUserResponse {
     success: boolean;
     data?: {
       id: string;
       name: string;
       email: string;
       age: number;
       createdAt: string;
       updatedAt: string;
     };
     message?: string;
   }
   ```

2. **Error Handling tốt hơn:**
   ```typescript
   try {
     const user = await this.userService.findOne(data.id);
     if (!user) {
       return { success: false, message: 'User not found' };
     }
     return { success: true, data: {...} };
   } catch (error) {
     return { success: false, message: error.message };
   }
   ```

3. **Validation:**
   ```typescript
   if (!data.id || typeof data.id !== 'string') {
     return { success: false, message: 'Invalid user ID' };
   }
   ```

