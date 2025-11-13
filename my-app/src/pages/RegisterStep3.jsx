import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Avatar,
  Box,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Checkbox,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  HStack,
  Icon,
  IconButton,
  Image as ChakraImage,
  Input,
  InputGroup,
  InputLeftElement,
  Stack,
  Text,
  useColorModeValue,
} from '@chakra-ui/react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FiCamera,
  FiShield,
  FiUser,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import * as authService from '../services/authApi';
import logo from '@/assets/logo.svg';

const TYPEWRITER_DURATION_MS = 3000;
const GAP_AFTER_TYPING_MS = 1000;

export default function RegisterStep3() {
  const { verifyRegisterOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || '');
  const [fullName, setFullName] = useState(location.state?.fullName || '');
  const [username, setUsername] = useState(location.state?.username || '');
  const [password] = useState(location.state?.password || '');
  const [profileImage, setProfileImage] = useState(
    location.state?.profileImage || null
  );
  const [profileImagePreview, setProfileImagePreview] = useState('');
  const [chessComId, setChessComId] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [imagesLoaded, setImagesLoaded] = useState(false);
  const fileInputRef = useRef(null);

  const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);

  const cardBg = useColorModeValue('white', 'gray.800');
  const cardBorder = useColorModeValue('gray.200', 'whiteAlpha.300');
  const mutedText = useColorModeValue('gray.600', 'gray.300');
  const dividerColor = useColorModeValue('gray.200', 'whiteAlpha.200');

  // Preload images
  useEffect(() => {
    const logoImg = new window.Image();
    const bgImg = new window.Image();
    let loadedCount = 0;

    const checkLoaded = () => {
      loadedCount++;
      if (loadedCount === 2) {
        setImagesLoaded(true);
      }
    };

    logoImg.onload = checkLoaded;
    bgImg.onload = checkLoaded;
    logoImg.src = logo;
    bgImg.src = '/background.png';
  }, []);

  // Looping typewriter effect
  useEffect(() => {
    if (!imagesLoaded) return;

    let typewriterTimer;
    let resetTimer;
    let currentIndex = 0;
    let isTyping = true;

    const LINE1 = "chess by";
    const LINE2 = "panchatantra";
    const TOTAL_CHARS = LINE1.length + LINE2.length;
    const typeInterval = TYPEWRITER_DURATION_MS / TOTAL_CHARS;

    const typeNextChar = () => {
      if (isTyping && currentIndex < TOTAL_CHARS) {
        if (currentIndex < LINE1.length) {
          setLine1(LINE1.slice(0, currentIndex + 1));
          setLine2("");
        } else {
          setLine1(LINE1);
          setLine2(LINE2.slice(0, currentIndex - LINE1.length + 1));
        }
        
        currentIndex++;
        typewriterTimer = setTimeout(typeNextChar, typeInterval);
      } else if (isTyping && currentIndex >= TOTAL_CHARS) {
        // Wait a bit, then reset and loop
        resetTimer = setTimeout(() => {
          setLine1("");
          setLine2("");
          currentIndex = 0;
          typewriterTimer = setTimeout(typeNextChar, GAP_AFTER_TYPING_MS);
        }, GAP_AFTER_TYPING_MS);
      }
    };

    typeNextChar();

    return () => {
      if (typewriterTimer) clearTimeout(typewriterTimer);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [imagesLoaded]);

  useEffect(() => {
    if (!email) {
      navigate('/register/step1');
    }
    if (profileImage?.dataUrl) {
      setProfileImagePreview(profileImage.dataUrl);
    }
  }, [email, navigate, profileImage]);

  // Auto-save profile info when fields change
  useEffect(() => {
    if (!chessComId.trim() || !acceptTerms) {
      return;
    }

    const saveTimer = setTimeout(async () => {
      setIsSaving(true);
      try {
        const result = await authService.saveRegisterStep3({
          email: normalizedEmail,
          chessComId: chessComId.trim(),
          profileImage: profileImage
            ? {
                dataUrl: profileImage.dataUrl,
                fileName: profileImage.fileName,
              }
            : null,
          acceptTerms: true,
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
  }, [chessComId, acceptTerms, normalizedEmail, profileImage]);

  const triggerProfileImagePicker = () => {
    fileInputRef.current?.click();
  };

  const handleProfileImageChange = (event) => {
    const file = event.target.files?.[0];

    setError('');
    setSuccess('');

    if (!file) {
      setProfileImage(null);
      setProfileImagePreview('');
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
        const newImage = {
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          dataUrl: reader.result,
        };
        setProfileImage(newImage);
        setProfileImagePreview(reader.result);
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
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFinish = async () => {
    if (!chessComId.trim()) {
      setError('Please enter your chess.com ID.');
      return;
    }

    if (!acceptTerms) {
      setError('You must accept the terms and conditions.');
      return;
    }

    setError('');
    setSuccess('');
    setIsSubmitting(true);

    // Save step 3 data first
    try {
      await authService.saveRegisterStep3({
        email: normalizedEmail,
        chessComId: chessComId.trim(),
        profileImage: profileImage
          ? {
              dataUrl: profileImage.dataUrl,
              fileName: profileImage.fileName,
            }
          : null,
        acceptTerms: true,
      });
    } catch (err) {
      console.error('Save step 3 error:', err);
    }

    // Now complete registration by creating the login record
    const finalPassword = password || location.state?.password || '';

    if (!finalPassword) {
      setError('Password is required. Please go back to step 2.');
      setIsSubmitting(false);
      return;
    }

    const result = await verifyRegisterOtp({
      requestId: null,
      otp: '',
      username: username,
      password: finalPassword,
      chessComId: chessComId.trim(),
      profileImage: profileImage
        ? {
            dataUrl: profileImage.dataUrl,
            fileName: profileImage.fileName,
          }
        : null,
      skipOtp: true,
      email: normalizedEmail,
      profileImageUrl: null,
      acceptTerms: true,
    });

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setSuccess('Account created successfully. Redirecting...');
    setTimeout(() => {
      navigate('/dashboard');
    }, 600);
  };

  const handleBack = () => {
    navigate('/register/step2', {
      state: {
        email: normalizedEmail,
        fullName,
        username,
        password: password || location.state?.password || '',
        profileImage: profileImage
          ? {
              dataUrl: profileImage.dataUrl,
              fileName: profileImage.fileName,
            }
          : null,
      },
    });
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
          <CardHeader pt={4} pb={4} px={4}>
            <Box
              display="flex"
              justifyContent="center"
              alignItems="center"
              w="100%"
              gap={{ base: 6, md: 8 }}
            >
              <Box
                w="125px"
                h="121px"
                overflow="hidden"
                display="flex"
                justifyContent="center"
                alignItems="flex-start"
              >
                <ChakraImage
                  src={logo}
                  alt="Chess app logo"
                  w="125px"
                  h="125px"
                  objectFit="contain"
                  transform="translateY(0)"
                  loading="eager"
                />
              </Box>
              <Stack spacing={0} align="flex-start" mt="-1rem">
                <Text
                  fontSize="2.4rem"
                  fontWeight="bold"
                  letterSpacing="wide"
                  color="green.600"
                  fontFamily="'Jitabata', cursive"
                  lineHeight="1"
                >
                  {line1}
                  {line1.length < "chess by".length && (
                    <Text
                      as="span"
                      sx={{
                        animation: "blink 1s infinite",
                      }}
                    >
                      |
                    </Text>
                  )}
                </Text>
                <Text
                  fontSize="2.4rem"
                  fontWeight="bold"
                  letterSpacing="wide"
                  color="green.700"
                  fontFamily="'Jitabata', cursive"
                  lineHeight="1"
                  mt="0.3rem"
                >
                  {line2}
                  {line1.length === "chess by".length && line2.length < "panchatantra".length && (
                    <Text
                      as="span"
                      sx={{
                        animation: "blink 1s infinite",
                      }}
                    >
                      |
                    </Text>
                  )}
                </Text>
              </Stack>
            </Box>
          </CardHeader>

        <CardBody pt={0}>
          <Stack spacing={6}>
            <Input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              display="none"
              onChange={handleProfileImageChange}
            />
            <Stack spacing={4}>
              <FormControl isRequired>
                <FormLabel>Chess.com ID</FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <Icon as={FiShield} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    value={chessComId}
                    onChange={(e) => setChessComId(e.target.value)}
                    type="text"
                    placeholder="Your public chess.com username"
                    focusBorderColor="purple.400"
                  />
                </InputGroup>
              </FormControl>

              <FormControl>
                <FormLabel>Profile photo (optional)</FormLabel>
                <HStack align="center" spacing={4}>
                  <Avatar
                    size="xl"
                    src={profileImagePreview || undefined}
                    name={fullName || username || 'Player'}
                  />
                  <Stack spacing={2}>
                    <Button
                      leftIcon={<Icon as={FiCamera} />}
                      variant="outline"
                      colorScheme="purple"
                      size="sm"
                      onClick={triggerProfileImagePicker}
                    >
                      {profileImage ? 'Change image' : 'Upload image'}
                    </Button>
                    {profileImage && (
                      <Button
                        variant="ghost"
                        size="xs"
                        colorScheme="red"
                        onClick={handleRemoveProfileImage}
                        alignSelf="flex-start"
                      >
                        Remove
                      </Button>
                    )}
                    <FormHelperText>
                      PNG, JPG, GIF, or WebP files up to 5 MB.
                    </FormHelperText>
                  </Stack>
                </HStack>
              </FormControl>

              <Checkbox
                isChecked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                colorScheme="purple"
              >
                I agree to the{' '}
                <Text as="span" color="purple.300" fontWeight="semibold">
                  terms & conditions
                </Text>
              </Checkbox>

              <Text fontSize="xs" color={mutedText}>
                You can update your chess.com link and preferences anytime from
                your profile settings.
              </Text>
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
              onClick={handleFinish}
              colorScheme="purple"
              size="lg"
              leftIcon={<Icon as={FiShield} />}
              isLoading={isSubmitting}
              isDisabled={
                isSubmitting || !chessComId.trim() || !acceptTerms
              }
              w="full"
            >
              Finish & Go to Dashboard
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
    </Box>
  );
}

