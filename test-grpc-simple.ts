import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { join } from 'path';

const PROTO_PATH = join(__dirname, './proto/user.proto');
const SERVER_URL = process.env.GRPC_URL || 'localhost:5000';

console.log('🔍 Kiểm tra kết nối gRPC server...');
console.log(`📡 Server: ${SERVER_URL}`);
console.log(`📄 Proto file: ${PROTO_PATH}`);

// Load proto file
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const userProto = grpc.loadPackageDefinition(packageDefinition) as any;

// Kiểm tra xem service có tồn tại không
if (!userProto.user || !userProto.user.UserService) {
  console.error('❌ Không tìm thấy UserService trong proto file');
  process.exit(1);
}

console.log('✅ Proto file đã load thành công');
console.log('📋 Available services:', Object.keys(userProto.user));

const userService = userProto.user.UserService;

// Create gRPC client
const client = new userService(
  SERVER_URL,
  grpc.credentials.createInsecure(),
);

// Test connection với deadline ngắn
const deadline = new Date();
deadline.setSeconds(deadline.getSeconds() + 5);

client.waitForReady(deadline, (error) => {
  if (error) {
    console.error('❌ Không thể kết nối đến gRPC server:', error.message);
    console.error('\n💡 Hãy đảm bảo:');
    console.error('   1. Server đang chạy: npm run start:dev hoặc npm run start:prod');
    console.error('   2. MongoDB đang chạy (nếu cần)');
    console.error('   3. Port 5000 không bị chặn');
    process.exit(1);
  }

  console.log('✅ Đã kết nối thành công đến gRPC server!\n');

  // Test CreateUser
  console.log('🧪 Test CreateUser...');
  client.CreateUser(
    {
      name: 'Test User',
      email: 'test@example.com',
      age: 25,
    },
    (error: any, response: any) => {
      if (error) {
        console.error('❌ CreateUser failed:', error.message);
        if (error.code === 14) {
          console.error('   Server có thể chưa sẵn sàng hoặc MongoDB chưa kết nối');
        }
      } else {
        console.log('✅ CreateUser success:', JSON.stringify(response, null, 2));
        const userId = response.id;

        // Test GetUser
        setTimeout(() => {
          console.log('\n🧪 Test GetUser...');
          client.GetUser({ id: userId }, (error: any, response: any) => {
            if (error) {
              console.error('❌ GetUser failed:', error.message);
            } else {
              console.log('✅ GetUser success:', JSON.stringify(response, null, 2));
            }

            // Test GetAllUsers
            setTimeout(() => {
              console.log('\n🧪 Test GetAllUsers...');
              client.GetAllUsers(
                { page: 1, limit: 10 },
                (error: any, response: any) => {
                  if (error) {
                    console.error('❌ GetAllUsers failed:', error.message);
                  } else {
                    console.log('✅ GetAllUsers success:', JSON.stringify(response, null, 2));
                  }
                  client.close();
                  console.log('\n✅ Test hoàn thành!');
                },
              );
            }, 500);
          });
        }, 500);
      }
    },
  );
});

