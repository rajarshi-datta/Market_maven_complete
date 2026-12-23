import React from 'react';
import ReactDOM from 'react-dom/client';
import { ChakraProvider, extendTheme } from '@chakra-ui/react';
import App from './App.jsx';
import './styles.css';

const theme = extendTheme({ config: { initialColorMode: 'dark', useSystemColorMode: false }, styles: { global: { body: { bg: '#090d16', color: '#eef2f8' } } } });
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><ChakraProvider theme={theme}><App /></ChakraProvider></React.StrictMode>
);
