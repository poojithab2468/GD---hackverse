import React, { useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import createContextHook from '@nkzw/create-context-hook';

export interface User {
  name: string;
  email: string;
}

interface RegisteredUser extends User {
  password?: string;
}

const USERS_STORAGE_KEY = 'gd_registered_users';

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    const loadAuth = async () => {
      try {
        const loggedIn = await AsyncStorage.getItem('isLoggedIn');
        if (loggedIn === 'true') {
          const name = await AsyncStorage.getItem('userName');
          const email = await AsyncStorage.getItem('userEmail');
          if (email) {
            setUser({ name: name || 'Fluent Learner', email });
            setIsLoggedIn(true);
          } else {
            setIsLoggedIn(false);
          }
        } else {
          setIsLoggedIn(false);
        }
      } catch (e) {
        console.error('Failed to load auth state', e);
        setIsLoggedIn(false);
      }
    };
    loadAuth();
  }, []);

  const login = useCallback(async (email: string, password?: string) => {
    try {
      const storedUsers = await AsyncStorage.getItem(USERS_STORAGE_KEY);
      const users: RegisteredUser[] = storedUsers ? JSON.parse(storedUsers) : [];
      
      const foundUser = users.find(u => u.email === email.toLowerCase());
      
      if (!foundUser) {
        throw new Error('User not found. Please sign up first.');
      }

      if (password && foundUser.password && foundUser.password !== password) {
        throw new Error('Invalid password');
      }

      await AsyncStorage.setItem('isLoggedIn', 'true');
      await AsyncStorage.setItem('userName', foundUser.name);
      await AsyncStorage.setItem('userEmail', foundUser.email);
      setUser({ name: foundUser.name, email: foundUser.email });
      setIsLoggedIn(true);
      return foundUser;
    } catch (e) {
      console.error('Login failed', e);
      throw e;
    }
  }, []);

  const register = useCallback(async (name: string, email: string, password?: string) => {
    try {
      const storedUsers = await AsyncStorage.getItem(USERS_STORAGE_KEY);
      const users: RegisteredUser[] = storedUsers ? JSON.parse(storedUsers) : [];
      
      if (users.some(u => u.email === email.toLowerCase())) {
        throw new Error('Email already registered');
      }

      const newUser: RegisteredUser = { name, email: email.toLowerCase(), password };
      const updatedUsers = [...users, newUser];
      
      await AsyncStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers));
      
      // Auto-login after registration
      await AsyncStorage.setItem('isLoggedIn', 'true');
      await AsyncStorage.setItem('userName', name);
      await AsyncStorage.setItem('userEmail', email.toLowerCase());
      setUser({ name, email: email.toLowerCase() });
      setIsLoggedIn(true);
      
      return newUser;
    } catch (e) {
      console.error('Registration failed', e);
      throw e;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await AsyncStorage.removeItem('isLoggedIn');
      await AsyncStorage.removeItem('userName');
      await AsyncStorage.removeItem('userEmail');
      setUser(null);
      setIsLoggedIn(false);
    } catch (e) {
      console.error('Failed to clear auth state', e);
    }
  }, []);

  return {
    user,
    isLoggedIn,
    login,
    register,
    logout,
  };
});
