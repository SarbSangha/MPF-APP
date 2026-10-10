function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing ${name}. Copy .env.example to .env.local.`);
  return value;
}

// EXPO_PUBLIC_* vars must be referenced statically so Expo can inline them.
export const config = {
  apiUrl: required('EXPO_PUBLIC_API_URL', process.env.EXPO_PUBLIC_API_URL),
  imageUrl: required('EXPO_PUBLIC_IMAGE_URL', process.env.EXPO_PUBLIC_IMAGE_URL),
  webUrl: required('EXPO_PUBLIC_WEB_URL', process.env.EXPO_PUBLIC_WEB_URL),
};
