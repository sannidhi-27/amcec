import React from 'react';
import { AuthGatewayPage } from './AuthGatewayPage';

export const TeacherLoginPage: React.FC = () => (
  <AuthGatewayPage defaultRole="faculty" defaultTab="login" />
);
