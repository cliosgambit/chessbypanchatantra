import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Badge,
  Box,
  Avatar,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Center,
  Checkbox,
  Divider,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  Icon,
  IconButton,
  Image,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  PinInput,
  PinInputField,
  FormHelperText,
  SimpleGrid,
  Stack,
  Text,
  useColorModeValue,
} from '@chakra-ui/react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiCamera,
  FiEye,
  FiEyeOff,
  FiLock,
  FiMail,
  FiPhone,
  FiRefreshCw,
  FiShield,
  FiUser,
  FiUserPlus,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import logo from '@/assets/logo.svg';

const STEPS = [
  {
    id: 'contact',
    title: 'Verify Contact',
    description:
      'Confirm your details and secure your account with an emailed OTP.',
  },
  {
    id: 'credentials',
    title: 'Profile & Security',
    description: 'Choose a unique username and a strong password.',
  },
  {
    id: 'profile',
    title: 'Chess Presence',
    description: 'Link your chess.com identity and accept the community terms.',
  },
];

export default function Register() {
  const {
    requestRegisterOtp,
    confirmRegisterEmail,
    verifyRegisterOtp,
    checkUsernameAvailability,
  } = useAuth();
  const [step, setStep] = useState('contact');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [requestId, setRequestId] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState({
    state: 'idle',
    message: '',
    available: false,
    suggestion: null,
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [chessComId, setChessComId] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [profileImage, setProfileImage] = useState(null);
  const [profileImagePreview, setProfileImagePreview] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const cooldownSeconds = 30;
  const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);
  const isEmailValid = useMemo(
    () => normalizedEmail.length > 0 && emailPattern.test(normalizedEmail),
    [normalizedEmail]
  );

  const activeStepIndex = useMemo(
    () => STEPS.findIndex((item) => item.id === step),
    [step]
  );

  const cardBg = useColorModeValue('white', 'gray.800');
  const cardBorder = useColorModeValue('gray.200', 'whiteAlpha.300');
  const mutedText = useColorModeValue('gray.600', 'gray.300');
  const dividerColor = useColorModeValue('gray.200', 'whiteAlpha.200');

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

  useEffect(() => {
    if (step !== 'credentials') {
      return;
    }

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
  }, [username, step, normalizedEmail, checkUsernameAvailability]);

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

    const result = await requestRegisterOtp({
      name: fullName.trim(),
      phoneNumber: phoneNumber.trim() || null,
      email: normalizedEmail,
    });

    setIsSubmitting(false);

    if (result.error) {
      const friendlyMessage =
        result.error === 'Email and password are required.'
          ? 'The server is still expecting the previous registration payload. Please restart the backend with the latest code.'
          : result.error;
      setError(friendlyMessage);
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
          'Email already verified. Continue to set up your credentials.'
      );
      setStep('credentials');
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

  const handleCredentialsContinue = () => {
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
    setStep('profile');
  };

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
        setProfileImage({
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          dataUrl: reader.result,
        });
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
    const requiresOtp = !emailVerified;

    if (requiresOtp) {
      if (!requestId) {
        setError('Please request an OTP before finishing registration.');
        setStep('contact');
        return;
      }

      if (otp.trim().length !== 6) {
        setError('Enter the 6-digit OTP to continue.');
        setStep('contact');
        return;
      }
    }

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

    const result = await verifyRegisterOtp({
      requestId: requiresOtp ? requestId : null,
      otp: requiresOtp ? otp.trim() : '',
      username: username.trim(),
      password,
      chessComId: chessComId.trim(),
      profileImage: profileImage
        ? {
            dataUrl: profileImage.dataUrl,
            fileName: profileImage.fileName,
          }
        : null,
      skipOtp: !requiresOtp,
      email: normalizedEmail,
      profileImageUrl: null,
      acceptTerms: true,
    });

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setEmailVerified(true);
    setSuccess('Account created successfully. Redirecting...');
    setTimeout(() => {
      navigate('/dashboard');
    }, 600);
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (step === 'contact') {
      if (emailVerified) {
        setStep('credentials');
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
          'Email verified successfully. Continue to create your credentials.'
      );
      setStep('credentials');
      return;
    }

    if (step === 'credentials') {
      handleCredentialsContinue();
      return;
    }

    await handleFinish();
  }

  let primaryButtonLabel = 'Send OTP';
  let primaryButtonIcon = FiMail;
  let primaryButtonDisabled = false;

  if (step === 'contact') {
    if (emailVerified) {
      primaryButtonLabel = 'Continue';
      primaryButtonIcon = FiUserPlus;
      primaryButtonDisabled = isSubmitting;
    } else if (!otpSent) {
      primaryButtonLabel = 'Send OTP';
      primaryButtonIcon = FiMail;
      primaryButtonDisabled =
        isSubmitting || !fullName.trim() || !isEmailValid;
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
      primaryButtonLabel = 'Continue';
      primaryButtonIcon = FiUserPlus;
      primaryButtonDisabled = isSubmitting || otp.trim().length !== 6;
    }
  } else if (step === 'credentials') {
    primaryButtonLabel = 'Continue';
    primaryButtonIcon = FiUserPlus;
    primaryButtonDisabled =
      isSubmitting ||
      username.trim().length < 3 ||
      !usernameStatus.available ||
      password.length < 6 ||
      password !== confirmPassword;
  } else {
    primaryButtonLabel = 'Finish & Go to Dashboard';
    primaryButtonIcon = FiShield;
    primaryButtonDisabled =
      isSubmitting ||
      !chessComId.trim() ||
      !acceptTerms ||
      !requestId ||
      !otp.trim();
  }

  const primaryButtonIsLoading =
    isSubmitting && (step === 'contact' || step === 'profile');

  const handleBack = () => {
    setError('');
    setSuccess('');
    if (step === 'profile') {
      setStep('credentials');
      return;
    }
    if (step === 'credentials') {
      setStep('contact');
    }
  };

  return (
    <Flex align="center" justify="center">
      <Card
        as="form"
        onSubmit={handleSubmit}
        bg={cardBg}
        borderWidth="1px"
        borderColor={cardBorder}
        shadow="xl"
        rounded="3xl"
        w="full"
        maxW="lg"
      >
        <CardHeader pb={4}>
          <Stack spacing={4}>
            <Box
              bg={useColorModeValue('white', 'whiteAlpha.200')}
              borderRadius="2xl"
              p={5}
              alignSelf="center"
              shadow="lg"
            >
              <Image
                src={logo}
                alt="Chess app logo"
                boxSize="96px"
                objectFit="contain"
              />
            </Box>
            <Badge
              alignSelf="flex-start"
              colorScheme="purple"
              variant="subtle"
              borderRadius="full"
              px={3}
              py={1}
              fontWeight="semibold"
              textTransform="uppercase"
              letterSpacing="wide"
              fontSize="xs"
            >
              Join the Community
            </Badge>
            <Heading size="lg">Create your Clio&apos;s Gambit account</Heading>
            <Text fontSize="sm" color={mutedText} maxW="sm">
              Build a rich chess profile, verify with a secure OTP, and start
              challenging players across the globe.
            </Text>
          </Stack>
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
              <Stack spacing={3}>
                {STEPS.map((item, index) => {
                  const active = index === activeStepIndex;
                  return (
                    <Box key={item.id}>
                      <HStack spacing={3} align="center">
                        <Badge
                          borderRadius="full"
                          px={3}
                          py={1}
                          colorScheme={active ? 'purple' : 'gray'}
                          variant={active ? 'solid' : 'subtle'}
                        >
                          {index + 1}
                        </Badge>
                        <Text
                          fontWeight={active ? 'semibold' : 'medium'}
                          color={active ? 'purple.400' : mutedText}
                        >
                          {item.title}
                        </Text>
                      </HStack>
                      <Text fontSize="sm" color={mutedText} mt={1} ml={12}>
                        {item.description}
                      </Text>
                    </Box>
                  );
                })}
              </Stack>
              <Divider />
            </Stack>

            <Stack spacing={4}>
              {step === 'contact' && (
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
                    <FormHelperText
                      color={
                        email.length === 0
                          ? mutedText
                          : isEmailValid
                          ? 'green.400'
                          : 'red.400'
                      }
                    >
                      {email.length === 0
                        ? 'We will use this to send your verification code.'
                        : isEmailValid
                        ? 'Email looks good!'
                        : 'Please enter a valid email address (e.g. user@domain.com).'}
                    </FormHelperText>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel>One-Time Password</FormLabel>
                    <Stack spacing={3}>
                      <HStack spacing={2}>
                        <PinInput
                          value={otp}
                          onChange={setOtp}
                          otp
                          size="lg"
                          focusBorderColor="purple.400"
                          isDisabled={!otpSent}
                        >
                          {Array.from({ length: 6 }).map((_, index) => (
                            <PinInputField key={index} />
                          ))}
                        </PinInput>
                      </HStack>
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
                </Stack>
              )}

              {step === 'credentials' && (
                <Stack spacing={5}>
                  <Center>
                    <Avatar
                      size="xl"
                      src={profileImagePreview || undefined}
                      name={fullName || username || 'Player'}
                      bg={profileImagePreview ? undefined : 'purple.100'}
                      color={profileImagePreview ? undefined : 'purple.700'}
                      icon={
                        profileImagePreview ? undefined : (
                          <Icon as={FiUser} fontSize="3xl" />
                        )
                      }
                    />
                  </Center>
                  <Center>
                    <Button
                      size="sm"
                      variant="ghost"
                      colorScheme="purple"
                      leftIcon={<Icon as={FiCamera} />}
                      onClick={triggerProfileImagePicker}
                    >
                      {profileImage ? 'Change photo' : 'Add photo'}
                    </Button>
                  </Center>
                  {profileImage && (
                    <Center>
                      <Button
                        size="xs"
                        variant="link"
                        colorScheme="red"
                        onClick={handleRemoveProfileImage}
                      >
                        Remove photo
                      </Button>
                    </Center>
                  )}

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
              )}

              {step === 'profile' && (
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
                    You can update your chess.com link and preferences anytime
                    from your profile settings.
                  </Text>
                </Stack>
              )}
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
              type="submit"
              colorScheme="purple"
              size="lg"
              leftIcon={
                primaryButtonIcon ? <Icon as={primaryButtonIcon} /> : undefined
              }
              isLoading={primaryButtonIsLoading}
              isDisabled={primaryButtonDisabled}
            >
              {primaryButtonLabel}
            </Button>
            {(step === 'credentials' || step === 'profile') && (
              <Button variant="outline" colorScheme="purple" onClick={handleBack}>
                Back
              </Button>
            )}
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
  );
}

