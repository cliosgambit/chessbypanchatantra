import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Box,
  Button,
  Card,
  CardBody,
  CardFooter,
  Center,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Icon,
  IconButton,
  Image as ChakraImage,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  SimpleGrid,
  Stack,
  Text,
  useColorModeValue,
  useDisclosure,
} from '@chakra-ui/react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FiCamera,
  FiEdit,
  FiEye,
  FiEyeOff,
  FiLock,
  FiRefreshCw,
  FiUser,
  FiUserPlus,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import * as authService from '../services/authApi';

const REGISTRATION_STORAGE_KEY = 'registration_step2_data';

// Sample profile images
const SAMPLE_PROFILE_IMAGES = [
  'duck.png',
  'fox.png',
  'goat.png',
  'otter.png',
  'panda.png',
  'rabbit.png',
  'tiger.png',
];

export default function RegisterStep2() {
  const { checkUsernameAvailability } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  // Load from localStorage or location state
  const loadSavedData = () => {
    try {
      const saved = localStorage.getItem(REGISTRATION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Clean up old data structure that might have large image data
        // Remove profileImage and profileImagePreview if they exist (too large)
        if (parsed.profileImage || parsed.profileImagePreview) {
          // Clear old large data and keep only metadata
          const cleaned = {
            email: parsed.email,
            fullName: parsed.fullName,
            username: parsed.username,
            password: parsed.password,
            confirmPassword: parsed.confirmPassword,
            selectedSampleImage: parsed.selectedSampleImage || null,
            hasUploadedImage: false,
            timestamp: parsed.timestamp || Date.now(),
          };
          try {
            localStorage.setItem(REGISTRATION_STORAGE_KEY, JSON.stringify(cleaned));
          } catch (e) {
            // If still too large, remove everything except essentials
            const minimal = {
              email: parsed.email,
              fullName: parsed.fullName,
              username: parsed.username,
              password: parsed.password,
              confirmPassword: parsed.confirmPassword,
            };
            localStorage.setItem(REGISTRATION_STORAGE_KEY, JSON.stringify(minimal));
          }
          return cleaned;
        }
        return parsed;
      }
    } catch (err) {
      console.error('Failed to load saved registration data:', err);
      // If error loading, try to clear corrupted data
      try {
        localStorage.removeItem(REGISTRATION_STORAGE_KEY);
      } catch (e) {
        console.error('Failed to clear corrupted localStorage data:', e);
      }
    }
    return null;
  };

  const savedData = loadSavedData();
  const [email, setEmail] = useState(
    location.state?.email || savedData?.email || ''
  );
  const [fullName, setFullName] = useState(
    location.state?.fullName || savedData?.fullName || ''
  );
  const [username, setUsername] = useState(savedData?.username || '');
  const [usernameStatus, setUsernameStatus] = useState({
    state: 'idle',
    message: '',
    available: false,
    suggestion: null,
  });
  const [password, setPassword] = useState(savedData?.password || '');
  const [confirmPassword, setConfirmPassword] = useState(savedData?.confirmPassword || '');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  // Initialize profile image state
  // Note: We don't restore uploaded images from localStorage (too large)
  // Only restore sample image selections
  const [profileImage, setProfileImage] = useState(null);
  const [profileImagePreview, setProfileImagePreview] = useState('');
  const [selectedSampleImage, setSelectedSampleImage] = useState(savedData?.selectedSampleImage || null);
  const [tempSelectedImage, setTempSelectedImage] = useState(null);
  const [tempSelectedSampleImage, setTempSelectedSampleImage] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef(null);
  const { isOpen, onOpen, onClose } = useDisclosure();

  // Check if user is restarting registration (coming from step 1)
  useEffect(() => {
    if (location.state?.email && location.state?.email !== savedData?.email) {
      // User is restarting with a different email - clear old data
      localStorage.removeItem(REGISTRATION_STORAGE_KEY);
      // Also delete incomplete registration from backend
      if (savedData?.email) {
        authService.deleteIncompleteRegistration(savedData.email).catch(console.error);
      }
    }
  }, [location.state?.email, savedData?.email]);

  const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);

  const cardBg = useColorModeValue('white', 'gray.800');
  const cardBorder = useColorModeValue('gray.200', 'whiteAlpha.300');
  const mutedText = useColorModeValue('gray.600', 'gray.300');
  const dividerColor = useColorModeValue('gray.200', 'whiteAlpha.200');
  const sampleImageBorder = useColorModeValue('gray.200', 'gray.600');

  // Save to localStorage whenever data changes (without large image data)
  useEffect(() => {
    if (email || username || password) {
      try {
        // Only save metadata, not the full base64 image data
        const dataToSave = {
          email,
          fullName,
          username,
          password,
          confirmPassword,
          // Only save sample image name, not uploaded image data (too large for localStorage)
          selectedSampleImage: selectedSampleImage || (profileImage?.isSample ? profileImage.fileName : null),
          // Don't save uploaded images to localStorage - they're too large
          hasUploadedImage: profileImage && !profileImage.isSample ? true : false,
          timestamp: Date.now(),
        };
        
        const dataString = JSON.stringify(dataToSave);
        // Check size before saving (localStorage limit is ~5-10MB)
        if (dataString.length > 4 * 1024 * 1024) {
          console.warn('Data too large for localStorage, skipping image data');
          // Save without image data if it's too large
          const dataWithoutImage = { ...dataToSave, hasUploadedImage: false };
          localStorage.setItem(REGISTRATION_STORAGE_KEY, JSON.stringify(dataWithoutImage));
        } else {
          localStorage.setItem(REGISTRATION_STORAGE_KEY, dataString);
        }
      } catch (error) {
        // If quota exceeded, try saving without image data
        if (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
          console.warn('localStorage quota exceeded, saving without image data');
          try {
            const dataToSave = {
              email,
              fullName,
              username,
              password,
              confirmPassword,
              selectedSampleImage: selectedSampleImage || null,
              hasUploadedImage: false,
              timestamp: Date.now(),
            };
            localStorage.setItem(REGISTRATION_STORAGE_KEY, JSON.stringify(dataToSave));
          } catch (e) {
            console.error('Failed to save to localStorage:', e);
          }
        } else {
          console.error('Error saving to localStorage:', error);
        }
      }
    }
  }, [email, fullName, username, password, confirmPassword, selectedSampleImage, profileImage]);

  // Restore sample image if one was previously selected (only once on mount)
  useEffect(() => {
    const loadSampleImage = async () => {
      if (selectedSampleImage && !profileImage && !profileImagePreview) {
        try {
          const response = await fetch(`/sample_profiles/${selectedSampleImage}`);
          if (response.ok) {
            const blob = await response.blob();
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                setProfileImagePreview(reader.result);
                setProfileImage({
                  fileName: selectedSampleImage,
                  fileSize: blob.size,
                  mimeType: blob.type,
                  dataUrl: reader.result,
                  isSample: true,
                });
              }
            };
            reader.onerror = () => {
              console.error('Failed to read sample image');
            };
            reader.readAsDataURL(blob);
          }
        } catch (error) {
          console.error('Failed to load sample image:', error);
          // Clear the selectedSampleImage if it fails to load
          setSelectedSampleImage(null);
        }
      }
    };
    
    // Only load on mount if we have a saved sample image
    if (selectedSampleImage) {
      loadSampleImage();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount

  // Update preview when profile image changes
  useEffect(() => {
    if (profileImage?.dataUrl) {
      setProfileImagePreview(profileImage.dataUrl);
    }
  }, [profileImage]);

  useEffect(() => {
    if (!email) {
      navigate('/register/step1');
    }
  }, [email, navigate]);

  // Auto-save credentials when fields change
  useEffect(() => {
    if (
      !username.trim() ||
      username.trim().length < 3 ||
      !usernameStatus.available ||
      password.length < 6 ||
      password !== confirmPassword
    ) {
      return;
    }

    const saveTimer = setTimeout(async () => {
      setIsSaving(true);
      try {
        const result = await authService.saveRegisterStep2({
          email: normalizedEmail,
          username: username.trim(),
          password,
          profileImage: profileImage
            ? {
                dataUrl: profileImage.dataUrl,
                fileName: profileImage.fileName,
              }
            : null,
        });
        if (result.error) {
          console.error('Auto-save failed:', result.error);
        }
      } catch (err) {
        console.error('Auto-save error:', err);
      } finally {
        setIsSaving(false);
      }
    }, 1000); // Debounce 1 second

    return () => clearTimeout(saveTimer);
  }, [
    username,
    password,
    confirmPassword,
    usernameStatus.available,
    normalizedEmail,
    profileImage,
  ]);

  useEffect(() => {
    const trimmed = username.trim();

    if (trimmed.length === 0) {
      setUsernameStatus({
        state: 'idle',
        message: '',
        available: false,
        suggestion: null,
      });
      return;
    }

    if (trimmed.length < 3) {
      setUsernameStatus({
        state: 'error',
        message: 'Username must be at least 3 characters.',
        available: false,
        suggestion: null,
      });
      return;
    }

    let cancelled = false;
    setUsernameStatus((prev) => ({
      ...prev,
      state: 'checking',
      message: 'Checking availability...',
      suggestion: null,
    }));

    const handle = setTimeout(async () => {
      const result = await checkUsernameAvailability(
        trimmed,
        normalizedEmail || undefined
      );

      if (cancelled) return;

      if (result.error) {
        setUsernameStatus({
          state: 'error',
          message: result.error,
          available: false,
          suggestion: null,
        });
        return;
      }

      if (result.available) {
        setUsernameStatus({
          state: 'available',
          message: 'Username available!',
          available: true,
          suggestion: null,
        });
      } else {
        setUsernameStatus({
          state: 'unavailable',
          message: 'Username is taken. Try another or use our suggestion.',
          available: false,
          suggestion: result.suggestion ?? null,
        });
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [username, normalizedEmail, checkUsernameAvailability]);

  const handleOpenImageModal = () => {
    // Initialize temp values with current selections
    // If a sample image is selected, prioritize it; otherwise use uploaded image
    if (selectedSampleImage) {
      setTempSelectedSampleImage(selectedSampleImage);
      setTempSelectedImage(null);
    } else {
      setTempSelectedImage(profileImage);
      setTempSelectedSampleImage(null);
    }
    onOpen();
  };

  const handleModalCancel = () => {
    // Reset temp values
    setTempSelectedImage(null);
    setTempSelectedSampleImage(null);
    onClose();
  };

  const handleModalSave = async () => {
    if (tempSelectedImage) {
      // Save uploaded image
      setProfileImage(tempSelectedImage);
      setProfileImagePreview(tempSelectedImage.dataUrl);
      setSelectedSampleImage(null);
    } else if (tempSelectedSampleImage) {
      // Save sample image
      try {
        const response = await fetch(`/sample_profiles/${tempSelectedSampleImage}`);
        if (!response.ok) {
          throw new Error('Failed to load image');
        }
        const blob = await response.blob();
        const reader = new FileReader();
        
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setSelectedSampleImage(tempSelectedSampleImage);
            setProfileImagePreview(reader.result);
            setProfileImage({
              fileName: tempSelectedSampleImage,
              fileSize: blob.size,
              mimeType: blob.type,
              dataUrl: reader.result,
              isSample: true,
            });
          }
        };
        
        reader.onerror = () => {
          setError('Failed to load the selected image. Please try again.');
        };
        
        reader.readAsDataURL(blob);
      } catch (err) {
        console.error('Error loading sample image:', err);
        setError('Failed to load the selected image. Please try again.');
        return;
      }
    } else {
      // No image selected - remove current image
      setProfileImage(null);
      setProfileImagePreview('');
      setSelectedSampleImage(null);
    }
    
    // Close modal and reset temp values
    setTempSelectedImage(null);
    setTempSelectedSampleImage(null);
    onClose();
  };

  const handleTempSelectSampleImage = (imageName) => {
    setTempSelectedSampleImage(imageName);
    setTempSelectedImage(null); // Clear uploaded image when selecting sample
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleTempUploadImage = () => {
    fileInputRef.current?.click();
  };

  const handleTempProfileImageChange = (event) => {
    const file = event.target.files?.[0];

    setError('');
    setSuccess('');

    if (!file) {
      setTempSelectedImage(null);
      setTempSelectedSampleImage(null);
      return;
    }

    if (!file.type.startsWith('image/')) {
      setError('Please choose a valid image file.');
      event.target.value = '';
      return;
    }

    if (file.size > PROFILE_IMAGE_MAX_BYTES) {
      const maxSizeMb = Math.max(
        1,
        Math.floor(PROFILE_IMAGE_MAX_BYTES / (1024 * 1024))
      );
      setError(`Profile image must be ${maxSizeMb} MB or smaller.`);
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setTempSelectedImage({
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          dataUrl: reader.result,
        });
        setTempSelectedSampleImage(null); // Clear sample image when uploading custom image
      }
    };
    reader.onerror = () => {
      setError('Could not read the selected file. Please try again.');
      event.target.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveProfileImage = () => {
    setProfileImage(null);
    setProfileImagePreview('');
    setSelectedSampleImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    // Update localStorage (the useEffect will handle saving)
  };

  const handleContinue = async () => {
    if (username.trim().length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }

    if (!usernameStatus.available) {
      setError('Please choose an available username.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError('');
    setSuccess('');
    setIsSubmitting(true);

    // Save step 2 data
    try {
      const result = await authService.saveRegisterStep2({
        email: normalizedEmail,
        username: username.trim(),
        password,
        profileImage: profileImage
          ? {
              dataUrl: profileImage.dataUrl,
              fileName: profileImage.fileName,
            }
          : null,
      });

      if (result.error) {
        setError(result.error);
        setIsSubmitting(false);
        return;
      }

      setSuccess('Credentials saved. Continuing to next step...');
      
      // Clear step 2 data from localStorage when moving to step 3
      localStorage.removeItem(REGISTRATION_STORAGE_KEY);
      
      setTimeout(() => {
        navigate('/register/step3', {
          state: {
            email: normalizedEmail,
            fullName,
            username: username.trim(),
            password: password, // Pass password to step 3
            profileImage: profileImage
              ? {
                  dataUrl: profileImage.dataUrl,
                  fileName: profileImage.fileName,
                }
              : null,
          },
        });
      }, 500);
    } catch (err) {
      setError('Failed to save credentials. Please try again.');
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    navigate('/register/step1');
  };

  return (
    <Box
      position="fixed"
      top={0}
      left={0}
      right={0}
      bottom={0}
      w="100vw"
      h="100vh"
      overflow="hidden"
      backgroundImage="url('/background.png')"
      backgroundSize="cover"
      backgroundPosition="left bottom"
      backgroundRepeat="no-repeat"
      bg="gray.900"
      zIndex={0}
      sx={{
        backgroundImage: "url('/background.png')",
        backgroundSize: "cover",
        backgroundPosition: "left bottom",
        backgroundRepeat: "no-repeat",
      }}
    >
      <Flex
        align="center"
        justify="center"
        w="100%"
        h="100%"
        minH="100vh"
        position="relative"
        zIndex={1}
        direction="column"
        gap={2}
      >
        <Card
          bg={cardBg}
          borderWidth="1px"
          borderColor={cardBorder}
          shadow="xl"
          rounded="3xl"
          w="full"
          maxW={{ base: "md", md: "lg" }}
        >
        <CardBody pt={4}>
          <Stack spacing={6}>
            <Input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              display="none"
              onChange={handleTempProfileImageChange}
            />
            <Stack spacing={4}>
              <FormControl>
                <FormLabel>Profile Photo</FormLabel>
                <Center>
                  <Box
                    w="96px"
                    h="96px"
                    borderRadius="md"
                    overflow="hidden"
                    bg={profileImagePreview ? undefined : 'purple.100'}
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    borderWidth="2px"
                    borderColor="purple.200"
                    position="relative"
                    _hover={{
                      borderColor: 'purple.400',
                    }}
                    transition="all 0.2s"
                  >
                    {profileImagePreview ? (
                      <ChakraImage
                        src={profileImagePreview}
                        alt="Profile preview"
                        w="100%"
                        h="100%"
                        objectFit="cover"
                      />
                    ) : (
                      <Icon as={FiUser} fontSize="3xl" color="purple.700" />
                    )}
                    {/* Pencil Edit Icon */}
                    <IconButton
                      aria-label="Edit photo"
                      icon={<Icon as={FiEdit} />}
                      size="sm"
                      borderRadius="full"
                      colorScheme="purple"
                      bg="purple.500"
                      color="white"
                      _hover={{
                        bg: 'purple.600',
                        transform: 'scale(1.1)',
                      }}
                      position="absolute"
                      bottom="-12px"
                      right="8px"
                      w="32px"
                      h="32px"
                      minW="32px"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenImageModal();
                      }}
                      boxShadow="lg"
                      transition="all 0.2s"
                      zIndex={2}
                    />
                  </Box>
                </Center>
              </FormControl>

              <FormControl isRequired>
                <FormLabel>Username</FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <Icon as={FiUser} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    type="text"
                    placeholder="e.g. endgame_maestro"
                    focusBorderColor="purple.400"
                  />
                </InputGroup>
                <FormHelperText
                  color={
                    usernameStatus.state === 'available'
                      ? 'green.400'
                      : usernameStatus.state === 'error' ||
                        usernameStatus.state === 'unavailable'
                      ? 'red.400'
                      : usernameStatus.state === 'checking'
                      ? 'purple.300'
                      : mutedText
                  }
                >
                  {usernameStatus.message ||
                    'Use letters, numbers, or underscores.'}
                </FormHelperText>
                {usernameStatus.suggestion &&
                  usernameStatus.state === 'unavailable' && (
                    <Button
                      mt={1}
                      size="sm"
                      variant="link"
                      colorScheme="purple"
                      leftIcon={<Icon as={FiRefreshCw} />}
                      onClick={() => setUsername(usernameStatus.suggestion)}
                    >
                      Try {usernameStatus.suggestion}
                    </Button>
                  )}
              </FormControl>

              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                <FormControl isRequired>
                  <FormLabel>Password</FormLabel>
                  <InputGroup>
                    <InputLeftElement pointerEvents="none">
                      <Icon as={FiLock} color="gray.400" />
                    </InputLeftElement>
                    <Input
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Create a secure password"
                      focusBorderColor="purple.400"
                    />
                    <InputRightElement>
                      <IconButton
                        variant="ghost"
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
                        icon={<Icon as={showPassword ? FiEyeOff : FiEye} />}
                        onClick={() => setShowPassword((prev) => !prev)}
                        size="sm"
                      />
                    </InputRightElement>
                  </InputGroup>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel>Confirm password</FormLabel>
                  <InputGroup>
                    <InputLeftElement pointerEvents="none">
                      <Icon as={FiLock} color="gray.400" />
                    </InputLeftElement>
                    <Input
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      type={showConfirm ? 'text' : 'password'}
                      placeholder="Re-enter your password"
                      focusBorderColor="purple.400"
                    />
                    <InputRightElement>
                      <IconButton
                        variant="ghost"
                        aria-label={
                          showConfirm
                            ? 'Hide confirmation'
                            : 'Show confirmation'
                        }
                        icon={<Icon as={showConfirm ? FiEyeOff : FiEye} />}
                        onClick={() => setShowConfirm((prev) => !prev)}
                        size="sm"
                      />
                    </InputRightElement>
                  </InputGroup>
                </FormControl>
              </SimpleGrid>
            </Stack>

            {success && (
              <Alert status="success" borderRadius="lg">
                <AlertIcon />
                <Box>
                  <AlertTitle>Success</AlertTitle>
                  <AlertDescription>{success}</AlertDescription>
                </Box>
              </Alert>
            )}
            {error && (
              <Alert status="error" borderRadius="lg">
                <AlertIcon />
                <Box>
                  <AlertTitle>Registration failed</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Box>
              </Alert>
            )}
          </Stack>
        </CardBody>

        <CardFooter pt={0} flexDirection="column" gap={4}>
          <Stack spacing={3}>
            <Button
              onClick={handleContinue}
              colorScheme="purple"
              size="lg"
              leftIcon={<Icon as={FiUserPlus} />}
              isLoading={isSubmitting}
              isDisabled={
                isSubmitting ||
                username.trim().length < 3 ||
                !usernameStatus.available ||
                password.length < 6 ||
                password !== confirmPassword
              }
              w="full"
            >
              Continue to Step 3
            </Button>
            <Button
              variant="outline"
              colorScheme="purple"
              onClick={handleBack}
              w="full"
            >
              Back
            </Button>
          </Stack>

          <Box h="1px" w="full" bg={dividerColor} />

          <Text fontSize="sm" color={mutedText} textAlign="center">
            Already have an account?{' '}
            <Link to="/login">
              <Text as="span" color="purple.300" fontWeight="semibold">
                Log in here
              </Text>
            </Link>
          </Text>
        </CardFooter>
        </Card>
      </Flex>

      {/* Image Selection Modal */}
      <Modal isOpen={isOpen} onClose={handleModalCancel} size="xl" isCentered>
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(10px)" />
        <ModalContent
          borderRadius="xl"
          position="relative"
          overflow="hidden"
          bg="transparent"
          boxShadow="none"
          sx={{
            backgroundImage: "url('/background.png')",
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
          }}
        >
          <ModalCloseButton zIndex={1} />
          <ModalBody pt={6} position="relative" zIndex={1}>
            <Stack spacing={4}>
              {/* Selected Image Preview */}
              <Center>
                <Box
                  w="120px"
                  h="120px"
                  borderRadius="md"
                  overflow="hidden"
                  bg={tempSelectedImage?.dataUrl || tempSelectedSampleImage ? undefined : 'purple.100'}
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                  borderWidth="2px"
                  borderColor="purple.300"
                >
                  {tempSelectedImage?.dataUrl ? (
                    <ChakraImage
                      src={tempSelectedImage.dataUrl}
                      alt="Selected preview"
                      w="100%"
                      h="100%"
                      objectFit="cover"
                    />
                  ) : tempSelectedSampleImage ? (
                    <ChakraImage
                      src={`/sample_profiles/${tempSelectedSampleImage}`}
                      alt="Selected preview"
                      w="100%"
                      h="100%"
                      objectFit="cover"
                    />
                  ) : (
                    <Icon as={FiUser} fontSize="4xl" color="purple.700" />
                  )}
                </Box>
              </Center>

              {/* Sample Images Grid */}
              <Box>
                <SimpleGrid columns={4} spacing={3}>
                  {SAMPLE_PROFILE_IMAGES.map((imageName) => (
                    <Box
                      key={imageName}
                      cursor="pointer"
                      onClick={() => handleTempSelectSampleImage(imageName)}
                      w="100%"
                      aspectRatio="1"
                      borderRadius="md"
                      overflow="hidden"
                      borderWidth="2px"
                      borderColor={
                        tempSelectedSampleImage === imageName
                          ? 'purple.500'
                          : sampleImageBorder
                      }
                      _hover={{
                        borderColor: 'purple.300',
                        transform: 'scale(1.05)',
                      }}
                      transition="all 0.2s"
                      position="relative"
                    >
                      <ChakraImage
                        src={`/sample_profiles/${imageName}`}
                        alt={imageName}
                        w="100%"
                        h="100%"
                        objectFit="cover"
                      />
                      {tempSelectedSampleImage === imageName && (
                        <Box
                          position="absolute"
                          top={0}
                          left={0}
                          right={0}
                          bottom={0}
                          bg="purple.500"
                          opacity={0.3}
                          display="flex"
                          alignItems="center"
                          justifyContent="center"
                        >
                          <Icon as={FiUser} color="white" fontSize="xl" />
                        </Box>
                      )}
                    </Box>
                  ))}
                </SimpleGrid>
              </Box>

              {/* Upload Your Own Image Button */}
              <Center pt={2}>
                <Button
                  size="md"
                  variant="outline"
                  colorScheme="purple"
                  leftIcon={<Icon as={FiCamera} />}
                  onClick={handleTempUploadImage}
                  w="full"
                >
                  Upload your own image
                </Button>
              </Center>
            </Stack>
          </ModalBody>

          <ModalFooter position="relative" zIndex={1}>
            <Button variant="ghost" mr={3} onClick={handleModalCancel}>
              Cancel
            </Button>
            <Button colorScheme="purple" onClick={handleModalSave}>
              Save
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}

