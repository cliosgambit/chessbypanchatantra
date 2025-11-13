# Sample Profile Images

This folder contains predefined profile images that users can choose from during registration.

## How to add images:

1. Upload your profile images to this folder (`public/sample_profiles/`)
2. Update the `SAMPLE_PROFILE_IMAGES` array in `src/pages/RegisterStep2.jsx` with your image filenames

Example:
```javascript
const SAMPLE_PROFILE_IMAGES = [
  'profile1.png',
  'profile2.jpg',
  'profile3.png',
  'avatar1.png',
  'avatar2.jpg',
];
```

## Image requirements:

- Supported formats: PNG, JPG, JPEG, WEBP, GIF
- Recommended size: Square images (e.g., 200x200px, 300x300px) work best
- File size: No specific limit, but smaller files load faster

## Notes:

- Images are automatically converted to base64 when selected by users
- The selected image will be highlighted with a purple border
- Users can also upload their own images instead of using predefined ones

