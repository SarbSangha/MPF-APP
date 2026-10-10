// Environment for tests: the same public values as .env.example, so modules that read
// `env` at import time work without a .env file (e.g. in CI).
process.env.EXPO_PUBLIC_APP_ENV = 'development';
process.env.EXPO_PUBLIC_API_URL = 'https://apis.mypropertyfact.in/api/v1/';
process.env.EXPO_PUBLIC_IMAGE_URL = 'https://apis.mypropertyfact.in/api/v1/get/images/';
process.env.EXPO_PUBLIC_WEB_URL = 'https://www.mypropertyfact.in';
