import React, { useState } from 'react';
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
  Stack,
  Text,
  useColorModeValue,
} from '@chakra-ui/react';
import { Link, useNavigate } from 'react-router-dom';
import { FiMail, FiLock, FiRefreshCw, FiEdit } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import logo from '@/assets/logo.svg';

export default function ForgotPassword() {
  const { requestPasswordResetOtp, resetPasswordWithOtp } = useAuth();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [requestId, setRequestId] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [step, setStep] = useState('email');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const cardBg = useColorModeValue('white', 'gray.800');
  const cardBorder = useColorModeValue('gray.200', 'whiteAlpha.200');
  const mutedText = useColorModeValue('gray.600', 'gray.300');
  const dividerColor = useColorModeValue('gray.200', 'whiteAlpha.200');

  const resetFlow = () => {
    setStep('email');
    setRequestId(null);
    setExpiresAt(null);
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsSubmitting(true);

    if (step === 'email') {
      const result = await requestPasswordResetOtp(email.trim());
      setIsSubmitting(false);

      if (result.error) {
        setError(result.error);
        return;
      }

      setRequestId(result.requestId);
      setExpiresAt(result.expiresAt);
      setSuccess('OTP sent. Check your email to continue.');
      setStep('otp');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      setIsSubmitting(false);
      return;
    }

    const result = await resetPasswordWithOtp(
      requestId,
      otp.trim(),
      newPassword
    );
    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setSuccess('Password updated. Redirecting to login...');
    setTimeout(() => {
      navigate('/login');
    }, 800);
  };

  const handleResend = async () => {
    setError('');
    setSuccess('');
    setIsSubmitting(true);
    const result = await requestPasswordResetOtp(email.trim());
    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setRequestId(result.requestId);
    setExpiresAt(result.expiresAt);
    setSuccess('A new OTP has been sent to your email.');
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
                  chess by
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
                  panchatantra
                </Text>
              </Stack>
            </Box>
          </CardHeader>
          <CardBody pt={0} pb={0} px={4}>
            <Stack spacing={2} mt={-2}>
              <Box h="1px" w="full" bg={dividerColor} mb={2} />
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
                    <AlertTitle>Request failed</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                  </Box>
                </Alert>
              )}
              <FormControl isRequired>
                <FormLabel>Email</FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none">
                    <Icon as={FiMail} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    type="email"
                    placeholder="you@example.com"
                    focusBorderColor="blue.400"
                    disabled={step === 'otp'}
                  />
                </InputGroup>
              </FormControl>
              {step === 'otp' && (
                <>
                  <FormControl isRequired>
                    <FormLabel>OTP</FormLabel>
                    <InputGroup>
                      <Input
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        placeholder="Enter 6-digit OTP"
                        focusBorderColor="blue.400"
                      />
                    </InputGroup>
                    {expiresAt && (
                      <Text mt={1} fontSize="xs" color={mutedText}>
                        Expires at: {new Date(expiresAt).toLocaleTimeString()}
                      </Text>
                    )}
                  </FormControl>
                  <FormControl isRequired>
                    <FormLabel>New Password</FormLabel>
                    <InputGroup>
                      <InputLeftElement pointerEvents="none">
                        <Icon as={FiLock} color="gray.400" />
                      </InputLeftElement>
                      <Input
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        type="password"
                        placeholder="••••••••"
                        focusBorderColor="blue.400"
                      />
                    </InputGroup>
                  </FormControl>
                  <FormControl isRequired>
                    <FormLabel>Confirm Password</FormLabel>
                    <InputGroup>
                      <InputLeftElement pointerEvents="none">
                        <Icon as={FiLock} color="gray.400" />
                      </InputLeftElement>
                      <Input
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        type="password"
                        placeholder="••••••••"
                        focusBorderColor="blue.400"
                      />
                    </InputGroup>
                  </FormControl>
                </>
              )}
            </Stack>
          </CardBody>
          <CardFooter
            pt={4}
            flexDirection="column"
            alignItems="stretch"
            gap={4}
          >
            <Stack spacing={3}>
              <Button
                type="submit"
                colorScheme="blue"
                size="lg"
                isLoading={isSubmitting}
                w="full"
              >
                {step === 'email' ? 'Send OTP' : 'Update Password'}
              </Button>
              {step === 'otp' && (
                <Stack direction="row" spacing={2}>
                  <Button
                    variant="ghost"
                    leftIcon={<Icon as={FiRefreshCw} />}
                    onClick={handleResend}
                    flex={1}
                  >
                    Resend OTP
                  </Button>
                  <Button
                    variant="outline"
                    leftIcon={<Icon as={FiEdit} />}
                    onClick={resetFlow}
                    flex={1}
                  >
                    Edit Email
                  </Button>
                </Stack>
              )}
            </Stack>
            <Box h="1px" w="full" bg={dividerColor} />
            <Text fontSize="sm" color={mutedText} textAlign="center">
              Remembered your password?{' '}
              <Link to="/login">
                <Text as="span" color="blue.300" fontWeight="semibold">
                  Back to login
                </Text>
              </Link>
            </Text>
          </CardFooter>
        </Card>
      </Flex>
    </Box>
  );
}

