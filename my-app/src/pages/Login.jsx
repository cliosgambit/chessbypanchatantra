import React, { useState, useEffect, useRef } from 'react';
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
  IconButton,
  Image as ChakraImage,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Stack,
  Text,
  useColorModeValue,
} from '@chakra-ui/react';
import { Link, useNavigate } from 'react-router-dom';
import { FiEye, FiEyeOff, FiLock, FiUser } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import logo from '@/assets/logo.svg';

const TYPEWRITER_DURATION_MS = 3000;
const GAP_AFTER_TYPING_MS = 1000;

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [imagesLoaded, setImagesLoaded] = useState(false);
  const [showLoginForm, setShowLoginForm] = useState(false);
  const [cardHeight, setCardHeight] = useState(200);
  const [isExpanding, setIsExpanding] = useState(false);
  const [expansionComplete, setExpansionComplete] = useState(false);
  const cardRef = useRef(null);
  const [targetHeight, setTargetHeight] = useState(600);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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

  // Typewriter and expansion effect
  useEffect(() => {
    if (!imagesLoaded) return;

    let typewriterTimer;
    let expandTimer;
    let expandInterval;
    let currentIndex = 0;

    const LINE1 = "chess by";
    const LINE2 = "panchatantra";
    const TOTAL_CHARS = LINE1.length + LINE2.length;
    const typeInterval = TYPEWRITER_DURATION_MS / TOTAL_CHARS;

    const typeNextChar = () => {
      if (currentIndex < TOTAL_CHARS) {
        if (currentIndex < LINE1.length) {
          setLine1(LINE1.slice(0, currentIndex + 1));
          setLine2("");
        } else {
          setLine1(LINE1);
          setLine2(LINE2.slice(0, currentIndex - LINE1.length + 1));
        }
        
        currentIndex++;
        typewriterTimer = setTimeout(typeNextChar, typeInterval);
      } else {
        // Start expanding card height gradually
        expandTimer = setTimeout(() => {
          // First, show the login form content (but keep it hidden) to measure its height
          setShowLoginForm(true);
          
          // Wait a bit for DOM to render, then measure and expand
          setTimeout(() => {
            if (cardRef.current) {
              const actualHeight = cardRef.current.scrollHeight;
              setTargetHeight(actualHeight);
              
              setIsExpanding(true);
              const startHeight = 200;
              const totalHeightDiff = actualHeight - startHeight;
              const totalDuration = 2000; // Total animation duration in ms (much slower)
              const frameRate = 16; // ~60fps (16ms per frame)
              const totalFrames = Math.ceil(totalDuration / frameRate);
              let currentFrame = 0;
              let currentHeight = startHeight;
              
              // Ease-in function: starts slow, speeds up
              const easeIn = (t) => t * t; // Quadratic ease-in
              
              expandInterval = setInterval(() => {
                currentFrame++;
                const progress = currentFrame / totalFrames;
                
                // Apply ease-in easing (starts slow, speeds up)
                const easedProgress = easeIn(progress);
                
                // Calculate new height based on eased progress
                currentHeight = startHeight + (totalHeightDiff * easedProgress);
                setCardHeight(Math.min(currentHeight, actualHeight));
                
                if (currentFrame >= totalFrames || currentHeight >= actualHeight) {
                  clearInterval(expandInterval);
                  setCardHeight(actualHeight);
                  // Mark expansion as complete, then show content
                  setExpansionComplete(true);
                  setIsExpanding(false);
                }
              }, frameRate);
            }
          }, 50);
        }, GAP_AFTER_TYPING_MS);
      }
    };

    typeNextChar();

    return () => {
      if (typewriterTimer) clearTimeout(typewriterTimer);
      if (expandTimer) clearTimeout(expandTimer);
      if (expandInterval) clearInterval(expandInterval);
    };
  }, [imagesLoaded]);

  const cardBg = useColorModeValue('white', 'gray.800');
  const cardBorder = useColorModeValue('gray.200', 'whiteAlpha.200');
  const mutedText = useColorModeValue('gray.600', 'gray.300');
  const dividerColor = useColorModeValue('gray.200', 'whiteAlpha.200');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || password.length === 0) {
      setError('Please enter your email/username and password.');
      return;
    }

    setIsSubmitting(true);
    const result = await login(trimmedIdentifier, password);
    setIsSubmitting(false);

    if (result?.error) {
      setError(result.error);
      return;
    }

    setSuccess('Login successful. Redirecting...');
    setTimeout(() => {
      navigate('/dashboard');
    }, 600);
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
        <>
          <style>
            {`
              @keyframes blink {
                0%, 50% { opacity: 1; }
                51%, 100% { opacity: 0; }
              }
              @keyframes jelly {
                0%, 100% { transform: scale(1); }
                25% { transform: scale(1.02, 0.98); }
                50% { transform: scale(0.98, 1.02); }
                75% { transform: scale(1.01, 0.99); }
              }
            `}
          </style>
          <Card
            ref={cardRef}
            as={showLoginForm ? "form" : "div"}
            onSubmit={showLoginForm ? handleSubmit : undefined}
            bg={cardBg}
            borderWidth="1px"
            borderColor={cardBorder}
            shadow="xl"
            rounded="3xl"
            w="full"
            maxW={{ base: "md", md: "lg" }}
            h={isExpanding ? `${cardHeight}px` : "auto"}
            transition={isExpanding ? "none" : "all 0.3s ease-in-out"}
            overflow="hidden"
            sx={{
              animation: expansionComplete ? "jelly 0.6s ease-in-out" : "none",
            }}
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
        {showLoginForm && (
          <Box
            opacity={expansionComplete ? 1 : 0}
            height={expansionComplete ? "auto" : 0}
            overflow={expansionComplete ? "visible" : "hidden"}
            transition="opacity 0.3s ease-in"
            style={{
              position: expansionComplete ? "relative" : "absolute",
              left: expansionComplete ? "auto" : "-9999px",
            }}
          >
            <CardBody pt={0} pb={0} px={4}>
          <Stack spacing={2} mt={-2}>
            <Box h="1px" w="full" bg={dividerColor} mb={2} />
            <FormControl isRequired>
              <FormLabel>Email or username</FormLabel>
              <InputGroup>
                <InputLeftElement pointerEvents="none">
                  <Icon as={FiUser} color="gray.400" />
                </InputLeftElement>
                <Input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  type="text"
                  placeholder="you@example.com or chessmaster"
                  focusBorderColor="blue.400"
                />
              </InputGroup>
            </FormControl>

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
                  placeholder="••••••••"
                  focusBorderColor="blue.400"
                />
                <InputRightElement>
                  <IconButton
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    icon={<Icon as={showPassword ? FiEyeOff : FiEye} />}
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowPassword((prev) => !prev)}
                  />
                </InputRightElement>
              </InputGroup>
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
                  <AlertTitle>Login failed</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Box>
              </Alert>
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
            >
              Sign In
            </Button>
          </Stack>

          <Box h="1px" w="full" bg={dividerColor} />

          <Text fontSize="sm" color={mutedText} textAlign="center">
            <Link to="/register">
              <Text as="span" color="blue.300" fontWeight="semibold">
                Create an Account
              </Text>
            </Link>
            {' • '}
            <Link to="/forgot-password">
              <Text as="span" color="blue.300" fontWeight="semibold">
                Forgot Password?
              </Text>
            </Link>
          </Text>
        </CardFooter>
          </Box>
        )}
          </Card>
        </>
      </Flex>
    </Box>
  );
}

