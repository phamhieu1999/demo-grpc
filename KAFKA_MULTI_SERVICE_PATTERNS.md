# Kafka: Truy Cập Nhiều Services Từ Một API

## 📋 Tổng Quan

Có **4 patterns chính** để một API của một service truy cập nhiều service khác qua Kafka:

1. **Parallel Requests** - Gọi song song (nhanh nhất)
2. **Sequential Requests** - Gọi tuần tự (có dependency)
3. **Batch Requests** - Gửi nhiều request cùng lúc
4. **Composite Pattern** - Endpoint tổng hợp

---

## 🚀 Pattern 1: Parallel Requests (Đã Implement)

### **Mô tả:**
Gọi nhiều services **cùng lúc** (parallel) để tối ưu performance.

### **Ví dụ trong code:**

```typescript
// services/product-service/product-rest.controller.ts
@Get('aggregated-data')
async getAggregatedDataViaKafka(
  @Query('userId') userId?: string,
  @Query('page') page: string = '1',
  @Query('limit') limit: string = '10',
) {
  // Gọi 3 services CÙNG LÚC (parallel)
  const [usersResponse, cartsResponse, ordersResponse] = await Promise.all([
    this.userKafkaClient.getAllUsers(parseInt(page), parseInt(limit)),
    this.cartKafkaClient.getAllCarts(parseInt(page), parseInt(limit), userId),
    this.orderKafkaClient.getAllOrders(parseInt(page), parseInt(limit), userId),
  ]);

  return {
    users: usersResponse?.data?.users || [],
    carts: cartsResponse?.data?.carts || [],
    orders: ordersResponse?.data?.orders || [],
  };
}
```

### **Ưu điểm:**
- ✅ **Nhanh nhất**: Tất cả requests chạy song song
- ✅ **Tối ưu thời gian**: Tổng thời gian = thời gian của request chậm nhất
- ✅ **Không phụ thuộc**: Các services độc lập

### **Nhược điểm:**
- ❌ Không thể sử dụng kết quả của service này cho service khác

### **Use Case:**
- Lấy dữ liệu độc lập từ nhiều services
- Dashboard, aggregated data
- Không có dependency giữa các services

---

## 🔄 Pattern 2: Sequential Requests (Có Dependency)

### **Mô tả:**
Gọi services **tuần tự** khi có dependency (service sau cần data từ service trước).

### **Ví dụ:**

```typescript
@Get('user-cart-order/:userId')
async getUserCartOrderSequential(@Param('userId') userId: string) {
  // Step 1: Lấy user trước
  const userResponse = await this.userKafkaClient.getUserById(userId);
  if (!userResponse.success) {
    throw new Error('User not found');
  }

  // Step 2: Lấy carts của user đó (cần userId từ step 1)
  const cartsResponse = await this.cartKafkaClient.getAllCarts(1, 10, userId);

  // Step 3: Lấy orders của user đó (cần userId từ step 1)
  const ordersResponse = await this.orderKafkaClient.getAllOrders(1, 10, userId);

  return {
    user: userResponse.data,
    carts: cartsResponse?.data?.carts || [],
    orders: ordersResponse?.data?.orders || [],
  };
}
```

### **Ưu điểm:**
- ✅ Có thể sử dụng kết quả của service trước cho service sau
- ✅ Logic rõ ràng, dễ debug

### **Nhược điểm:**
- ❌ Chậm hơn: Tổng thời gian = tổng thời gian tất cả requests
- ❌ Nếu service đầu fail → không thể gọi service sau

### **Use Case:**
- Cần userId để lấy carts/orders
- Cần orderId để lấy order details
- Có dependency chain

---

## 📦 Pattern 3: Batch Requests (Gửi Nhiều Request Cùng Lúc)

### **Mô tả:**
Gửi **nhiều request cùng pattern** đến cùng một service hoặc nhiều services.

### **Ví dụ:**

```typescript
@Get('batch-users')
async getBatchUsers(@Query('userIds') userIds: string) {
  const userIdArray = userIds.split(',');
  
  // Gửi nhiều request cùng lúc
  const userPromises = userIdArray.map(userId =>
    this.userKafkaClient.getUserById(userId)
  );
  
  const userResponses = await Promise.all(userPromises);
  
  return {
    users: userResponses
      .filter(res => res.success)
      .map(res => res.data),
    failed: userResponses.filter(res => !res.success).length,
  };
}
```

### **Ưu điểm:**
- ✅ Xử lý nhiều items cùng lúc
- ✅ Tối ưu khi cần lấy nhiều records

### **Nhược điểm:**
- ❌ Có thể overload service nếu quá nhiều requests
- ❌ Cần xử lý error cho từng request

### **Use Case:**
- Lấy nhiều users/carts/orders theo IDs
- Bulk operations

---

## 🎯 Pattern 4: Composite Pattern (Endpoint Tổng Hợp)

### **Mô tả:**
Tạo một endpoint **tổng hợp** gọi nhiều services và combine kết quả.

### **Ví dụ:**

```typescript
@Get('dashboard/:userId')
async getDashboardData(@Param('userId') userId: string) {
  // Parallel: Lấy user, carts, orders cùng lúc
  const [userResponse, cartsResponse, ordersResponse] = await Promise.all([
    this.userKafkaClient.getUserById(userId),
    this.cartKafkaClient.getAllCarts(1, 10, userId),
    this.orderKafkaClient.getAllOrders(1, 10, userId),
  ]);

  // Tính toán thống kê
  const totalCartValue = cartsResponse?.data?.carts?.reduce(
    (sum, cart) => sum + (cart.total || 0),
    0
  ) || 0;

  const totalOrderValue = ordersResponse?.data?.orders?.reduce(
    (sum, order) => sum + (order.total || 0),
    0
  ) || 0;

  return {
    user: userResponse?.data || null,
    statistics: {
      totalCarts: cartsResponse?.data?.total || 0,
      totalOrders: ordersResponse?.data?.total || 0,
      totalCartValue,
      totalOrderValue,
      averageOrderValue: ordersResponse?.data?.orders?.length > 0
        ? totalOrderValue / ordersResponse?.data?.orders?.length
        : 0,
    },
    carts: cartsResponse?.data?.carts || [],
    orders: ordersResponse?.data?.orders || [],
    method: 'Kafka',
  };
}
```

### **Ưu điểm:**
- ✅ Client chỉ cần 1 request thay vì nhiều requests
- ✅ Có thể tính toán, aggregate data
- ✅ Giảm network overhead

### **Nhược điểm:**
- ❌ Endpoint có thể phức tạp
- ❌ Nếu một service fail → toàn bộ fail (có thể xử lý partial)

---

## 🔧 Pattern 5: Hybrid (Parallel + Sequential)

### **Mô tả:**
Kết hợp parallel và sequential để tối ưu.

### **Ví dụ:**

```typescript
@Get('user-full-profile/:userId')
async getUserFullProfile(@Param('userId') userId: string) {
  // Step 1: Lấy user (cần trước)
  const userResponse = await this.userKafkaClient.getUserById(userId);
  if (!userResponse.success) {
    throw new Error('User not found');
  }

  // Step 2: Parallel - Lấy carts và orders cùng lúc (sau khi có userId)
  const [cartsResponse, ordersResponse] = await Promise.all([
    this.cartKafkaClient.getAllCarts(1, 10, userId),
    this.orderKafkaClient.getAllOrders(1, 10, userId),
  ]);

  return {
    user: userResponse.data,
    carts: cartsResponse?.data?.carts || [],
    orders: ordersResponse?.data?.orders || [],
  };
}
```

### **Ưu điểm:**
- ✅ Tối ưu: Sequential cho dependency, parallel cho independent
- ✅ Balance giữa performance và logic

---

## 📊 So Sánh Các Patterns

| Pattern | Thời Gian | Use Case | Complexity |
|---------|-----------|----------|------------|
| **Parallel** | ⚡ Nhanh nhất | Independent data | ⭐⭐ |
| **Sequential** | 🐌 Chậm nhất | Có dependency | ⭐ |
| **Batch** | ⚡ Nhanh | Nhiều items cùng type | ⭐⭐⭐ |
| **Composite** | ⚡ Nhanh | Dashboard, aggregated | ⭐⭐⭐ |
| **Hybrid** | ⚡ Nhanh | Mixed requirements | ⭐⭐⭐⭐ |

---

## 💡 Best Practices

### **1. Error Handling**

```typescript
async getDataWithErrorHandling() {
  try {
    const [users, carts, orders] = await Promise.all([
      this.userKafkaClient.getAllUsers(1, 10).catch(() => ({ data: { users: [] } })),
      this.cartKafkaClient.getAllCarts(1, 10).catch(() => ({ data: { carts: [] } })),
      this.orderKafkaClient.getAllOrders(1, 10).catch(() => ({ data: { orders: [] } })),
    ]);

    return {
      users: users?.data?.users || [],
      carts: carts?.data?.carts || [],
      orders: orders?.data?.orders || [],
    };
  } catch (error) {
    // Fallback hoặc throw error
    throw error;
  }
}
```

### **2. Timeout**

```typescript
import { timeout, catchError } from 'rxjs/operators';
import { of } from 'rxjs';

async getDataWithTimeout() {
  const response = await firstValueFrom(
    this.kafkaClient.send('user.get.all', { page: 1, limit: 10 }).pipe(
      timeout(5000), // 5 seconds timeout
      catchError(() => of({ success: false, data: { users: [] } })),
    ),
  );
  return response;
}
```

### **3. Retry Logic**

```typescript
import { retry } from 'rxjs/operators';

async getDataWithRetry() {
  const response = await firstValueFrom(
    this.kafkaClient.send('user.get.all', { page: 1, limit: 10 }).pipe(
      timeout(5000),
      retry(3), // Retry 3 lần nếu fail
    ),
  );
  return response;
}
```

### **4. Partial Success**

```typescript
async getDataPartialSuccess() {
  const results = await Promise.allSettled([
    this.userKafkaClient.getAllUsers(1, 10),
    this.cartKafkaClient.getAllCarts(1, 10),
    this.orderKafkaClient.getAllOrders(1, 10),
  ]);

  return {
    users: results[0].status === 'fulfilled' ? results[0].value?.data?.users : [],
    carts: results[1].status === 'fulfilled' ? results[1].value?.data?.carts : [],
    orders: results[2].status === 'fulfilled' ? results[2].value?.data?.orders : [],
  };
}
```

---

## 🎯 Ví Dụ Thực Tế

### **Scenario: E-commerce Dashboard**

```typescript
@Get('dashboard/:userId')
async getDashboard(@Param('userId') userId: string) {
  // Step 1: Lấy user (cần trước)
  const user = await this.userKafkaClient.getUserById(userId);
  if (!user.success) throw new Error('User not found');

  // Step 2: Parallel - Lấy tất cả data cùng lúc
  const [carts, orders, products] = await Promise.all([
    this.cartKafkaClient.getAllCarts(1, 100, userId),
    this.orderKafkaClient.getAllOrders(1, 100, userId),
    this.productService.findAll(1, 10), // Local service
  ]);

  // Step 3: Tính toán statistics
  const stats = {
    totalCarts: carts?.data?.total || 0,
    totalOrders: orders?.data?.total || 0,
    totalSpent: orders?.data?.orders?.reduce((sum, o) => sum + o.total, 0) || 0,
  };

  return {
    user: user.data,
    statistics: stats,
    recentCarts: carts?.data?.carts?.slice(0, 5) || [],
    recentOrders: orders?.data?.orders?.slice(0, 5) || [],
    recommendedProducts: products.products.slice(0, 5),
  };
}
```

---

## ⚠️ Lưu Ý Quan Trọng

1. **Kafka Overhead**: Mỗi request qua Kafka có overhead, nên cân nhắc khi nào dùng Kafka vs gRPC
2. **Timeout**: Luôn set timeout để tránh đợi vô hạn
3. **Error Handling**: Xử lý lỗi cho từng service riêng biệt
4. **Performance**: Parallel > Sequential, nhưng cần đảm bảo services có thể handle concurrent requests
5. **Circuit Breaker**: Cân nhắc implement circuit breaker cho resilience

---

## 📝 Tóm Tắt

- **Parallel**: Dùng khi các services độc lập → Nhanh nhất
- **Sequential**: Dùng khi có dependency → Chậm nhưng đảm bảo logic
- **Batch**: Dùng khi cần lấy nhiều items cùng type → Tối ưu bulk operations
- **Composite**: Dùng cho dashboard, aggregated data → Giảm network calls
- **Hybrid**: Kết hợp cả hai → Balance tốt nhất

