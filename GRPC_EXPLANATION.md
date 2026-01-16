# Giải thích cách hoạt động của gRPC trong các API

## 1. Tổng quan về gRPC

gRPC (gRPC Remote Procedure Call) là một framework RPC mã nguồn mở được phát triển bởi Google. Nó sử dụng **Protocol Buffers (protobuf)** làm định dạng serialization và **HTTP/2** làm transport layer.

### Ưu điểm của gRPC so với REST API:
- ✅ **Hiệu suất cao**: Sử dụng HTTP/2 với multiplexing, binary protocol
- ✅ **Type-safe**: Định nghĩa rõ ràng qua proto files
- ✅ **Streaming**: Hỗ trợ streaming dữ liệu (client, server, bidirectional)
- ✅ **Code generation**: Tự động generate code từ proto files
- ✅ **Hỗ trợ nhiều ngôn ngữ**: Có thể giao tiếp giữa các ngôn ngữ khác nhau

---

## 2. Kiến trúc gRPC trong NestJS

### 2.1. Luồng hoạt động tổng quan

```
┌─────────────┐                    ┌─────────────┐
│   Client    │                    │   Server    │
│  (gRPC)     │                    │  (NestJS)   │
└──────┬──────┘                    └──────┬──────┘
       │                                  │
       │  1. Load Proto File              │
       │     (định nghĩa service)          │
       │                                  │
       │  2. Tạo gRPC Client              │
       │     với UserService              │
       │                                  │
       │  3. Gọi method                   │
       │     CreateUser(data)             │
       │─────────────────────────────────>│
       │                                  │  4. NestJS nhận request
       │                                  │     qua @GrpcMethod decorator
       │                                  │
       │                                  │  5. Controller xử lý
       │                                  │     gọi UserService
       │                                  │
       │                                  │  6. Service thao tác
       │                                  │     với MongoDB
       │                                  │
       │  7. Nhận response                │
       │<─────────────────────────────────│
       │                                  │
```

---

## 3. Các thành phần chính

### 3.1. Proto File (`proto/user.proto`)

Proto file là **hợp đồng (contract)** định nghĩa:
- **Service**: Các RPC methods có sẵn
- **Messages**: Cấu trúc dữ liệu request/response

```protobuf
service UserService {
  rpc CreateUser (CreateUserRequest) returns (UserResponse);
  rpc GetUser (GetUserRequest) returns (UserResponse);
  // ...
}

message CreateUserRequest {
  string name = 1;
  string email = 2;
  int32 age = 3;
}
```

**Vai trò:**
- Định nghĩa API contract giữa client và server
- Tự động generate code cho cả client và server
- Đảm bảo type safety

---

### 3.2. Server Setup (`src/main.ts`)

```typescript
const app = await NestFactory.createMicroservice<MicroserviceOptions>(
  AppModule,
  {
    transport: Transport.GRPC,  // Sử dụng gRPC transport
    options: {
      package: 'user',           // Package name trong proto
      protoPath: 'proto/user.proto',  // Đường dẫn đến proto file
      url: '0.0.0.0:5000',       // Địa chỉ lắng nghe
    },
  },
);
```

**Cách hoạt động:**
1. NestJS load proto file và parse định nghĩa
2. Tạo gRPC server trên port 5000
3. Đăng ký các methods từ proto file
4. Lắng nghe các gRPC requests

---

### 3.3. Controller (`src/user/user.controller.ts`)

Controller sử dụng decorator `@GrpcMethod` để đăng ký các RPC methods:

```typescript
@GrpcMethod('UserService', 'CreateUser')
async CreateUser(data: CreateUserDto) {
  const user = await this.userService.create(data);
  return this.mapUserToResponse(user);
}
```

**Cách hoạt động:**

1. **Decorator `@GrpcMethod`**:
   - Tham số 1: `'UserService'` - Tên service trong proto
   - Tham số 2: `'CreateUser'` - Tên RPC method
   - NestJS tự động map method này với RPC call từ client

2. **Request Flow**:
   ```
   Client gọi CreateUser 
   → gRPC server nhận request
   → NestJS routing đến method có @GrpcMethod('UserService', 'CreateUser')
   → Controller method được gọi với data từ request
   → Xử lý business logic
   → Return response (tự động serialize thành protobuf)
   → Client nhận response
   ```

3. **Data Mapping**:
   - Request từ client (protobuf) → TypeScript object
   - Response từ controller → protobuf → client

---

### 3.4. Client (`test-grpc-client.ts`)

Client sử dụng proto file để tạo gRPC client:

```typescript
// 1. Load proto file
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {...});
const userProto = grpc.loadPackageDefinition(packageDefinition);

// 2. Tạo client
const userService = userProto.user.UserService;
const client = new userService(SERVER_URL, grpc.credentials.createInsecure());

// 3. Gọi RPC method
client.CreateUser(
  { name: 'John', email: 'john@example.com', age: 25 },
  (error, response) => {
    // Handle response
  }
);
```

**Cách hoạt động:**

1. **Load Proto**: Parse proto file để hiểu cấu trúc service
2. **Tạo Client**: Khởi tạo client với địa chỉ server
3. **Gọi Method**: 
   - Client serialize data thành protobuf
   - Gửi qua HTTP/2 đến server
   - Nhận response và deserialize

---

## 4. So sánh với REST API

### REST API (HTTP/JSON)
```http
POST /api/users
Content-Type: application/json

{
  "name": "John",
  "email": "john@example.com",
  "age": 25
}
```

### gRPC
```typescript
client.CreateUser({
  name: 'John',
  email: 'john@example.com',
  age: 25
}, callback);
```

**Khác biệt:**

| Đặc điểm | REST API | gRPC |
|----------|----------|------|
| **Protocol** | HTTP/1.1 | HTTP/2 |
| **Format** | JSON (text) | Protobuf (binary) |
| **Contract** | OpenAPI/Swagger | Proto file |
| **Type Safety** | Runtime validation | Compile-time |
| **Performance** | Chậm hơn | Nhanh hơn (binary) |
| **Streaming** | Không hỗ trợ tốt | Hỗ trợ tốt |
| **Browser** | Hỗ trợ tốt | Cần gRPC-Web |

---

## 5. Luồng xử lý chi tiết: CreateUser

### Bước 1: Client gọi method
```typescript
client.CreateUser({
  name: 'Nguyễn Văn A',
  email: 'nguyenvana@example.com',
  age: 25
}, callback);
```

### Bước 2: Serialization
- Client serialize object thành protobuf binary format
- Gửi qua HTTP/2 connection

### Bước 3: Server nhận request
- gRPC server nhận binary data
- Deserialize thành object theo định nghĩa trong proto
- Route đến method tương ứng

### Bước 4: NestJS xử lý
```typescript
@GrpcMethod('UserService', 'CreateUser')
async CreateUser(data: CreateUserDto) {
  // data = { name: 'Nguyễn Văn A', email: '...', age: 25 }
  const user = await this.userService.create(data);
  return this.mapUserToResponse(user);
}
```

### Bước 5: Business Logic
```typescript
// UserService.create()
async create(createUserDto: CreateUserDto): Promise<User> {
  const createdUser = new this.userModel(createUserDto);
  return createdUser.save(); // Lưu vào MongoDB
}
```

### Bước 6: Response
- Controller return object
- NestJS serialize thành protobuf
- Gửi về client qua HTTP/2

### Bước 7: Client nhận response
```typescript
callback(null, {
  id: '6969af2ffb96e9eb7f2d8d71',
  name: 'Nguyễn Văn A',
  email: 'nguyenvana@example.com',
  age: 25,
  createdAt: '2026-01-16T03:23:27.050Z',
  updatedAt: '2026-01-16T03:23:27.050Z'
});
```

---

## 6. Các loại RPC trong gRPC

### 6.1. Unary RPC (hiện tại đang dùng)
```protobuf
rpc CreateUser (CreateUserRequest) returns (UserResponse);
```
- Client gửi 1 request → Server trả về 1 response
- Giống như function call thông thường

### 6.2. Server Streaming
```protobuf
rpc GetUsersStream (GetAllUsersRequest) returns (stream UserResponse);
```
- Client gửi 1 request → Server trả về nhiều responses (stream)

### 6.3. Client Streaming
```protobuf
rpc CreateUsersStream (stream CreateUserRequest) returns (UserResponse);
```
- Client gửi nhiều requests (stream) → Server trả về 1 response

### 6.4. Bidirectional Streaming
```protobuf
rpc Chat (stream Message) returns (stream Message);
```
- Cả client và server đều stream dữ liệu

---

## 7. Error Handling

### Trong Controller:
```typescript
@GrpcMethod('UserService', 'GetUser')
async GetUser(data: { id: string }) {
  const user = await this.userService.findOne(data.id);
  if (!user) {
    throw new Error('User not found'); // Tự động convert thành gRPC error
  }
  return this.mapUserToResponse(user);
}
```

### Trong Client:
```typescript
client.GetUser({ id: 'invalid-id' }, (error, response) => {
  if (error) {
    console.error('Error:', error.message); // "User not found"
    console.error('Code:', error.code);     // gRPC error code
  } else {
    console.log('Success:', response);
  }
});
```

---

## 8. Tóm tắt

### Quy trình hoạt động:

1. **Định nghĩa Contract**: Proto file định nghĩa service và messages
2. **Server Setup**: NestJS load proto và tạo gRPC server
3. **Controller Mapping**: `@GrpcMethod` decorator map methods với RPC calls
4. **Client Connection**: Client load proto và tạo connection
5. **Request/Response**: 
   - Client serialize → gRPC binary → Server deserialize
   - Server xử lý → serialize → gRPC binary → Client deserialize

### Lợi ích:
- ✅ Type-safe communication
- ✅ High performance (binary protocol)
- ✅ Code generation tự động
- ✅ Hỗ trợ streaming
- ✅ Cross-language compatibility

### Khi nào dùng gRPC:
- ✅ Microservices communication
- ✅ High-performance APIs
- ✅ Real-time streaming
- ✅ Internal services (không phải public API)
- ❌ Không phù hợp cho browser clients (cần gRPC-Web)

---

## 9. Code Examples

### Server Side (NestJS)
```typescript
// main.ts - Khởi tạo gRPC server
const app = await NestFactory.createMicroservice(AppModule, {
  transport: Transport.GRPC,
  options: {
    package: 'user',
    protoPath: 'proto/user.proto',
    url: '0.0.0.0:5000',
  },
});

// controller.ts - Xử lý RPC calls
@GrpcMethod('UserService', 'CreateUser')
async CreateUser(data: CreateUserDto) {
  return await this.userService.create(data);
}
```

### Client Side
```typescript
// Load proto và tạo client
const proto = grpc.loadPackageDefinition(protoLoader.loadSync('proto/user.proto'));
const client = new proto.user.UserService('localhost:5000', grpc.credentials.createInsecure());

// Gọi RPC method
client.CreateUser({ name: 'John', email: 'john@example.com', age: 25 }, (error, response) => {
  if (error) {
    console.error('Error:', error);
  } else {
    console.log('User created:', response);
  }
});
```

