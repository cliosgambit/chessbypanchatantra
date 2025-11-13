import React from "react";
import { Box, Heading, Text, Button } from "@chakra-ui/react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <Box mt={8} p={6} borderWidth={1} borderRadius="md">
      <Heading size="md" mb={4}>Dashboard</Heading>
      <Text mb={2}>Welcome, <b>{user?.email}</b></Text>
      <Button colorScheme="red" onClick={handleLogout}>Logout</Button>
    </Box>
  );
}
