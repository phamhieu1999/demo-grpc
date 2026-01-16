import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { join } from 'path';

const PROTO_PATH = join(__dirname, './proto/user.proto');
const SERVER_URL = process.env.USER_SERVICE_URL || 'localhost:5001';

// Load proto file
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const userProto = grpc.loadPackageDefinition(packageDefinition) as any;
const userService = userProto.user.UserService;

// Create gRPC client
const client = new userService(
  SERVER_URL,
  grpc.credentials.createInsecure(),
);

// Test functions
async function testCreateUser() {
  console.log('\n=== Test CreateUser ===');
  return new Promise((resolve, reject) => {
    client.CreateUser(
      {
        name: 'Nguyễn Văn A',
        email: 'nguyenvana@example.com',
        age: 25,
      },
      (error: any, response: any) => {
        if (error) {
          console.error('Error:', error.message);
          reject(error);
        } else {
          console.log('Success:', JSON.stringify(response, null, 2));
          resolve(response);
        }
      },
    );
  });
}

async function testGetAllUsers() {
  console.log('\n=== Test GetAllUsers ===');
  return new Promise((resolve, reject) => {
    client.GetAllUsers(
      {
        page: 1,
        limit: 10,
      },
      (error: any, response: any) => {
        if (error) {
          console.error('Error:', error.message);
          reject(error);
        } else {
          console.log('Success:', JSON.stringify(response, null, 2));
          resolve(response);
        }
      },
    );
  });
}

async function testGetUser(userId: string) {
  console.log('\n=== Test GetUser ===');
  return new Promise((resolve, reject) => {
    client.GetUser(
      { id: userId },
      (error: any, response: any) => {
        if (error) {
          console.error('Error:', error.message);
          reject(error);
        } else {
          console.log('Success:', JSON.stringify(response, null, 2));
          resolve(response);
        }
      },
    );
  });
}

async function testUpdateUser(userId: string) {
  console.log('\n=== Test UpdateUser ===');
  return new Promise((resolve, reject) => {
    client.UpdateUser(
      {
        id: userId,
        name: 'Nguyễn Văn B',
        age: 30,
      },
      (error: any, response: any) => {
        if (error) {
          console.error('Error:', error.message);
          reject(error);
        } else {
          console.log('Success:', JSON.stringify(response, null, 2));
          resolve(response);
        }
      },
    );
  });
}

async function testDeleteUser(userId: string) {
  console.log('\n=== Test DeleteUser ===');
  return new Promise((resolve, reject) => {
    client.DeleteUser(
      { id: userId },
      (error: any, response: any) => {
        if (error) {
          console.error('Error:', error.message);
          reject(error);
        } else {
          console.log('Success:', JSON.stringify(response, null, 2));
          resolve(response);
        }
      },
    );
  });
}

// Main test function
async function runTests() {
  console.log('🚀 Bắt đầu test gRPC Client...');
  console.log(`📡 Kết nối đến: ${SERVER_URL}`);

  try {
    // Test 1: Create User
    const createResponse: any = await testCreateUser();
    const userId = createResponse.id;

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Test 2: Get All Users
    await testGetAllUsers();

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Test 3: Get User by ID
    await testGetUser(userId);

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Test 4: Update User
    await testUpdateUser(userId);

    // Wait a bit
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Test 5: Delete User
    await testDeleteUser(userId);

    console.log('\n✅ Tất cả tests đã hoàn thành!');
  } catch (error: any) {
    console.error('\n❌ Test thất bại:', error.message);
    process.exit(1);
  } finally {
    client.close();
  }
}

// Run tests
runTests();

