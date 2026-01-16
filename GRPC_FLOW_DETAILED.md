# Luồng hoạt động chi tiết của gRPC trong project

## Ví dụ cụ thể: CreateUser API

### 1. Proto Definition (Contract)

```protobuf
// proto/user.proto
service UserService {
  rpc CreateUser (CreateUserRequest) returns (UserResponse);
}

message CreateUserRequest {
  string name = 1;
  string email = 2;
  int32 age = 3;
}

message UserResponse {
  string id = 1;
  string name = 2;
  string email = 3;
  int32 age = 4;
  string createdAt = 5;
  string updatedAt = 6;
}
```

**Ý nghĩa:**
- Định nghĩa "hợp đồng" giữa client và server
- `CreateUserRequest` là input
- `UserResponse` là output
- Các số (1, 2, 3...) là field numbers dùng cho binary encoding

---

### 2. Server Side - Khởi tạo (main.ts)

```typescript
// src/main.ts
const app = await NestFactory.createMicroservice<MicroserviceOptions>(
  AppModule,
  {
    transport: Transport.GRPC,  // ← Chọn gRPC làm transport
    options: {
      package: 'user',           // ← Package name trong proto
      protoPath: 'proto/user.proto', // ← Đường dẫn proto file
      url: '0.0.0.0:5000',       // ← Lắng nghe trên port 5000
    },
  },
);
```

**Quá trình:**
1. NestJS đọc file `proto/user.proto`
2. Parse và hiểu cấu trúc `UserService` với method `CreateUser`
3. Tạo gRPC server trên port 5000
4. Đăng ký các methods từ proto file
5. Sẵn sàng nhận requests

---

### 3. Controller - Xử lý Request

```typescript
// src/user/user.controller.ts
@GrpcMethod('UserService', 'CreateUser')  // ← Map với RPC method
async CreateUser(data: CreateUserDto) {
  // data đã được deserialize từ protobuf → TypeScript object
  // data = { name: 'Nguyễn Văn A', email: '...', age: 25 }
  
  const user = await this.userService.create(data);
  return this.mapUserToResponse(user);
}
```

**Cách hoạt động của `@GrpcMethod`:**
- Tham số 1: `'UserService'` → Tên service trong proto
- Tham số 2: `'CreateUser'` → Tên RPC method
- NestJS tự động:
  - Nhận gRPC request cho `UserService.CreateUser`
  - Deserialize protobuf → TypeScript object
  - Gọi method `CreateUser` với data
  - Serialize response → protobuf
  - Gửi về client

---

### 4. Service - Business Logic

```typescript
// src/user/user.service.ts
async create(createUserDto: CreateUserDto): Promise<User> {
  const createdUser = new this.userModel(createUserDto);
  return createdUser.save(); // Lưu vào MongoDB
}
```

**Quá trình:**
1. Nhận DTO từ controller
2. Tạo MongoDB document
3. Lưu vào database
4. Trả về User object

---

### 5. Client Side - Gọi API

```typescript
// test-grpc-client.ts

// Bước 1: Load proto file
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

// Bước 2: Parse proto và lấy service
const userProto = grpc.loadPackageDefinition(packageDefinition);
const userService = userProto.user.UserService;

// Bước 3: Tạo client
const client = new userService(
  'localhost:5000',
  grpc.credentials.createInsecure(),
);

// Bước 4: Gọi RPC method
client.CreateUser(
  {
    name: 'Nguyễn Văn A',
    email: 'nguyenvana@example.com',
    age: 25,
  },
  (error, response) => {
    if (error) {
      console.error('Error:', error.message);
    } else {
      console.log('Success:', response);
      // response = {
      //   id: '6969af2ffb96e9eb7f2d8d71',
      //   name: 'Nguyễn Văn A',
      //   email: 'nguyenvana@example.com',
      //   age: 25,
      //   createdAt: '2026-01-16T03:23:27.050Z',
      //   updatedAt: '2026-01-16T03:23:27.050Z'
      // }
    }
  }
);
```

---

## Luồng dữ liệu chi tiết

### Request Flow (Client → Server)

```
┌─────────────────────────────────────────────────────────────┐
│ CLIENT SIDE                                                  │
├─────────────────────────────────────────────────────────────┤
│ 1. JavaScript Object                                         │
│    { name: 'Nguyễn Văn A', email: '...', age: 25 }          │
│                                                              │
│ 2. Serialize → Protobuf Binary                               │
│    [Binary data theo định nghĩa CreateUserRequest]           │
│                                                              │
│ 3. HTTP/2 Request                                            │
│    POST /user.UserService/CreateUser                         │
│    Headers: Content-Type: application/grpc                  │
│    Body: [Binary protobuf data]                              │
└─────────────────────────────────────────────────────────────┘
                            ↓
                    [Network Layer]
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ SERVER SIDE (NestJS)                                         │
├─────────────────────────────────────────────────────────────┤
│ 4. gRPC Server nhận HTTP/2 request                           │
│                                                              │
│ 5. Deserialize Protobuf → TypeScript Object                 │
│    { name: 'Nguyễn Văn A', email: '...', age: 25 }          │
│                                                              │
│ 6. Route đến @GrpcMethod('UserService', 'CreateUser')       │
│                                                              │
│ 7. Controller method được gọi                               │
│    CreateUser(data)                                          │
│                                                              │
│ 8. Service xử lý business logic                             │
│    userService.create(data) → MongoDB                       │
│                                                              │
│ 9. Response object                                           │
│    { id: '...', name: '...', ... }                          │
│                                                              │
│ 10. Serialize → Protobuf Binary                             │
│     [Binary data theo định nghĩa UserResponse]               │
│                                                              │
│ 11. HTTP/2 Response                                          │
│     Status: 200 OK                                           │
│     Body: [Binary protobuf data]                             │
└─────────────────────────────────────────────────────────────┘
                            ↓
                    [Network Layer]
                            ↓
┌─────────────────────────────────────────────────────────────┐
│ CLIENT SIDE                                                  │
├─────────────────────────────────────────────────────────────┤
│ 12. Deserialize Protobuf → JavaScript Object                │
│     { id: '...', name: '...', ... }                         │
│                                                              │
│ 13. Callback được gọi với response                          │
│     callback(null, response)                                 │
└─────────────────────────────────────────────────────────────┘
```

---

## So sánh với REST API

### REST API tương đương:

**Request:**
```http
POST /api/users HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{
  "name": "Nguyễn Văn A",
  "email": "nguyenvana@example.com",
  "age": 25
}
```

**Response:**
```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "6969af2ffb96e9eb7f2d8d71",
  "name": "Nguyễn Văn A",
  "email": "nguyenvana@example.com",
  "age": 25,
  "createdAt": "2026-01-16T03:23:27.050Z",
  "updatedAt": "2026-01-16T03:23:27.050Z"
}
```

### gRPC tương đương:

**Request:**
- Protocol: HTTP/2
- Path: `/user.UserService/CreateUser`
- Content-Type: `application/grpc`
- Body: Binary protobuf (nhỏ hơn JSON ~30-50%)

**Response:**
- Protocol: HTTP/2
- Status: gRPC status code
- Body: Binary protobuf

**Ưu điểm:**
- ✅ Binary format → nhỏ hơn, nhanh hơn
- ✅ HTTP/2 → multiplexing, header compression
- ✅ Type-safe từ proto definition
- ✅ Streaming support

---

## Các decorator quan trọng

### @GrpcMethod

```typescript
@GrpcMethod('UserService', 'CreateUser')
async CreateUser(data: CreateUserDto) { ... }
```

**Cách hoạt động:**
- NestJS scan tất cả methods có decorator này
- Đăng ký với gRPC server
- Khi có request đến `UserService.CreateUser` → gọi method này

**Có thể bỏ tham số thứ 2:**
```typescript
@GrpcMethod()  // Tự động lấy tên từ method name
async CreateUser(data: CreateUserDto) { ... }
```

---

## Error Handling

### Server throw error:

```typescript
@GrpcMethod('UserService', 'GetUser')
async GetUser(data: { id: string }) {
  const user = await this.userService.findOne(data.id);
  if (!user) {
    throw new Error('User not found');  // ← Tự động convert thành gRPC error
  }
  return this.mapUserToResponse(user);
}
```

### Client nhận error:

```typescript
client.GetUser({ id: 'invalid' }, (error, response) => {
  if (error) {
    console.log(error.code);      // gRPC status code (ví dụ: 5 = NOT_FOUND)
    console.log(error.message);    // "User not found"
    console.log(error.details);    // Chi tiết lỗi
  }
});
```

**gRPC Status Codes:**
- `0` = OK
- `1` = CANCELLED
- `2` = UNKNOWN
- `3` = INVALID_ARGUMENT
- `4` = DEADLINE_EXCEEDED
- `5` = NOT_FOUND
- `14` = UNAVAILABLE
- ...

---

## Tóm tắt

### Điểm quan trọng:

1. **Proto file là contract**: Định nghĩa rõ ràng API giữa client và server
2. **@GrpcMethod decorator**: Map TypeScript methods với RPC methods
3. **Automatic serialization**: NestJS tự động serialize/deserialize
4. **Binary protocol**: Hiệu suất cao hơn JSON
5. **HTTP/2**: Hỗ trợ multiplexing và streaming

### Luồng đơn giản:

```
Client Object → Protobuf → HTTP/2 → Server
                                    ↓
                              Deserialize
                                    ↓
                              Controller
                                    ↓
                              Service → MongoDB
                                    ↓
                              Response Object
                                    ↓
                              Protobuf → HTTP/2 → Client
```

