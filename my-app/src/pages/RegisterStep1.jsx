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
  CardHeader,
  Flex,
  FormControl,
  FormLabel,
  Icon,
  Image as ChakraImage,
  Input,
  InputGroup,
  InputLeftElement,
  PinInput,
  PinInputField,
  Stack,
  Text,
  useColorModeValue,
} from '@chakra-ui/react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiMail,
  FiPhone,
  FiRefreshCw,
  FiUser,
  FiUserPlus,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import * as authService from '../services/authApi';
import logo from '@/assets/logo.svg';

const TYPEWRITER_DURATION_MS = 3000;
const GAP_AFTER_TYPING_MS = 1000;

export default function RegisterStep1() {
  const { requestRegisterOtp, confirmRegisterEmail } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [requestId, setRequestId] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [imagesLoaded, setImagesLoaded] = useState(false);

  const cooldownSeconds = 30;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);
  const isEmailValid = useMemo(
    () => normalizedEmail.length > 0 && emailPattern.test(normalizedEmail),
    [normalizedEmail]
  );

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

  // Auto-save contact info when fields change
  useEffect(() => {
    if (!fullName.trim() || !isEmailValid) {
      return;
    }

    const saveTimer = setTimeout(async () => {
      setIsSaving(true);
      try {
        const result = await authService.saveRegisterStep1({
          name: fullName.trim(),
          phoneNumber: phoneNumber.trim() || null,
          email: normalizedEmail,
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
  }, [fullName, phoneNumber, normalizedEmail, isEmailValid]);


  useEffect(() => {
    if (resendCooldown <= 0) {
      return;
    }

    const timer = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleEmailChange = (value) => {
    setError('');
    setSuccess('');
    setEmailVerified(false);
    if (otpSent) {
      setOtp('');
      setOtpSent(false);
      setRequestId(null);
      setExpiresAt(null);
      setResendCooldown(0);
    }
    setEmail(value);
  };

  const handleSendOtp = async (isResend = false) => {
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    if (!normalizedEmail || !isEmailValid) {
      setError('Please enter a valid email address.');
      return;
    }

    setError('');
    setSuccess('');
    setIsSubmitting(true);

    // Save step 1 data first
    try {
      await authService.saveRegisterStep1({
        name: fullName.trim(),
        phoneNumber: phoneNumber.trim() || null,
        email: normalizedEmail,
      });
    } catch (err) {
      console.error('Save step 1 error:', err);
    }

    const result = await requestRegisterOtp({
      name: fullName.trim(),
      phoneNumber: phoneNumber.trim() || null,
      email: normalizedEmail,
    });

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    if (result.alreadyVerified) {
      setEmailVerified(true);
      setOtp('');
      setOtpSent(false);
      setRequestId(null);
      setExpiresAt(null);
      setSuccess(
        result.message ||
          'Email already verified. Redirecting to next step...'
      );
      
      // Auto-redirect if already verified
      setTimeout(() => {
        navigate('/register/step2', {
          state: { email: normalizedEmail, fullName: fullName.trim() },
        });
      }, 800);
      return;
    }

    setRequestId(result.requestId);
    setExpiresAt(result.expiresAt);
    setOtpSent(true);
    setResendCooldown(cooldownSeconds);
    if (isResend) {
      setOtp('');
    }
    setSuccess(
      isResend
        ? 'A new OTP has been sent to your email.'
        : 'OTP sent to your email. Enter it to continue.'
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (emailVerified) {
      navigate('/register/step2', {
        state: { email: normalizedEmail, fullName: fullName.trim() },
      });
      return;
    }

    if (!otpSent) {
      await handleSendOtp(false);
      return;
    }

    if (!otp.trim()) {
      if (resendCooldown > 0) {
        return;
      }
      await handleSendOtp(true);
      return;
    }

    if (otp.trim().length !== 6) {
      setError('Please enter the 6-digit OTP.');
      return;
    }

    if (!requestId) {
      setError(
        'We could not find your OTP request. Please request a new verification code.'
      );
      return;
    }

    setIsSubmitting(true);
    const result = await confirmRegisterEmail(requestId, otp.trim());
    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setEmailVerified(true);
    setOtp('');
    setOtpSent(false);
    setRequestId(null);
    setExpiresAt(null);
    setResendCooldown(0);
    setSuccess(
      result.message ||
        'Email verified successfully. Redirecting to next step...'
    );

    // Auto-redirect to step 2 after successful verification
    setTimeout(() => {
      navigate('/register/step2', {
        state: { email: normalizedEmail, fullName: fullName.trim() },
      });
    }, 800);
  };

  const handleContinue = () => {
    if (!emailVerified) {
      setError('Please verify your email first.');
      return;
    }
    // Clear any old step 2 data when starting fresh
    localStorage.removeItem('registration_step2_data');
    navigate('/register/step2', {
      state: { email: normalizedEmail, fullName: fullName.trim() },
    });
  };

  let primaryButtonLabel = 'Send OTP';
  let primaryButtonIcon = FiMail;
  let primaryButtonDisabled = false;

  if (emailVerified) {
    primaryButtonLabel = 'Continue to Step 2';
    primaryButtonIcon = FiUserPlus;
    primaryButtonDisabled = isSubmitting;
  } else if (!otpSent) {
    primaryButtonLabel = 'Send OTP';
    primaryButtonIcon = FiMail;
    primaryButtonDisabled = isSubmitting || !fullName.trim() || !isEmailValid;
  } else if (!otp.trim()) {
    primaryButtonLabel =
      resendCooldown > 0
        ? `Resend OTP (${resendCooldown}s)`
        : 'Resend OTP';
    primaryButtonIcon = FiRefreshCw;
    primaryButtonDisabled =
      isSubmitting ||
      resendCooldown > 0 ||
      !fullName.trim() ||
      !isEmailValid;
  } else {
    primaryButtonLabel = 'Verify & Continue';
    primaryButtonIcon = FiUserPlus;
    primaryButtonDisabled = isSubmitting || otp.trim().length !== 6;
  }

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
        <>
          <style>
            {`
              @keyframes blink {
                0%, 50% { opacity: 1; }
                51%, 100% { opacity: 0; }
              }
            `}
          </style>
        <Card
          as="form"
          onSubmit={handleSubmit}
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
          <Stack spacing={4}>
            <FormControl isRequired>
              <FormLabel>Full name</FormLabel>
              <InputGroup>
                <InputLeftElement pointerEvents="none">
                  <Icon as={FiUser} color="gray.400" />
                </InputLeftElement>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  type="text"
                  placeholder="Your real name"
                  focusBorderColor="purple.400"
                />
              </InputGroup>
            </FormControl>

            <FormControl>
              <FormLabel>Phone number</FormLabel>
              <InputGroup>
                <InputLeftElement pointerEvents="none">
                  <Icon as={FiPhone} color="gray.400" />
                </InputLeftElement>
                <Input
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  type="tel"
                  placeholder="Optional contact number"
                  focusBorderColor="purple.400"
                />
              </InputGroup>
            </FormControl>

            <FormControl isRequired>
              <FormLabel>Email address</FormLabel>
              <InputGroup>
                <InputLeftElement pointerEvents="none">
                  <Icon as={FiMail} color="gray.400" />
                </InputLeftElement>
                <Input
                  value={email}
                  onChange={(e) => handleEmailChange(e.target.value)}
                  type="email"
                  placeholder="you@example.com"
                  focusBorderColor="purple.400"
                  isInvalid={email.length > 0 && !isEmailValid}
                />
              </InputGroup>
            </FormControl>

            <FormControl isRequired>
              <FormLabel>One-Time Password</FormLabel>
              <Stack spacing={3}>
                <Flex gap={2}>
                  <PinInput
                    value={otp}
                    onChange={setOtp}
                    otp
                    size="lg"
                    focusBorderColor="purple.400"
                    isDisabled={!otpSent || isSubmitting}
                    onComplete={(value) => {
                      if (value.length === 6 && requestId && !isSubmitting && !emailVerified) {
                        // Auto-verify when complete
                        setTimeout(async () => {
                          setIsSubmitting(true);
                          const result = await confirmRegisterEmail(requestId, value.trim());
                          setIsSubmitting(false);

                          if (result.error) {
                            setError(result.error);
                            return;
                          }

                          setEmailVerified(true);
                          setOtp('');
                          setOtpSent(false);
                          setRequestId(null);
                          setExpiresAt(null);
                          setResendCooldown(0);
                          setSuccess(
                            result.message ||
                              'Email verified successfully. Redirecting to next step...'
                          );

                          // Auto-redirect to step 2 after successful verification
                          setTimeout(() => {
                            navigate('/register/step2', {
                              state: { email: normalizedEmail, fullName: fullName.trim() },
                            });
                          }, 800);
                        }, 200);
                      }
                    }}
                  >
                    {Array.from({ length: 6 }).map((_, index) => (
                      <PinInputField key={index} />
                    ))}
                  </PinInput>
                </Flex>
                <Text fontSize="xs" color={mutedText}>
                  {otpSent
                    ? 'Check your inbox for the code.'
                    : 'Send an OTP to verify your email address.'}{' '}
                  {expiresAt && (
                    <Text as="span" fontWeight="semibold" color="purple.400">
                      Expires at {new Date(expiresAt).toLocaleTimeString()}
                    </Text>
                  )}
                </Text>
              </Stack>
            </FormControl>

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
                  <AlertTitle>Verification failed</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Box>
              </Alert>
            )}
          </Stack>
        </CardBody>

        <CardFooter pt={0} flexDirection="column" gap={4}>
          <Stack spacing={3}>
            <Button
              type={emailVerified ? 'button' : 'submit'}
              onClick={emailVerified ? handleContinue : undefined}
              colorScheme="purple"
              size="lg"
              leftIcon={<Icon as={primaryButtonIcon} />}
              isLoading={isSubmitting}
              isDisabled={primaryButtonDisabled}
              w="full"
            >
              {primaryButtonLabel}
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
        </>
      </Flex>
    </Box>
  );
}

