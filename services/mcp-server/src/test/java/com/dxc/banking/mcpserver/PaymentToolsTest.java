package com.dxc.banking.mcpserver;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PaymentToolsTest {

    @Mock
    private GatewayClient gatewayClient;

    @Test
    void createPaymentForwardsTokenAndCallsGatewayOnce() {
        when(gatewayClient.post(eq("/payments"), eq("le-token"), any())).thenReturn("{\"id\":1}");

        PaymentTools tools = new PaymentTools(gatewayClient);
        String result = tools.createPayment("le-token", 1L, 2L, new BigDecimal("50.00"));

        assertThat(result).isEqualTo("{\"id\":1}");
        verify(gatewayClient).post(eq("/payments"), eq("le-token"), any());
    }

    @Test
    void getPaymentCallsCorrectPathWithToken() {
        ArgumentCaptor<String> pathCaptor = ArgumentCaptor.forClass(String.class);
        when(gatewayClient.get(pathCaptor.capture(), eq("mon-token"))).thenReturn("{\"id\":42}");

        PaymentTools tools = new PaymentTools(gatewayClient);
        String result = tools.getPayment("mon-token", 42L);

        assertThat(pathCaptor.getValue()).isEqualTo("/payments/42");
        assertThat(result).isEqualTo("{\"id\":42}");
    }

    @Test
    void deniedPaymentSurfacesTheGatewayErrorAsIs() {
        when(gatewayClient.post(eq("/payments"), eq("token-invalide"), any()))
                .thenReturn("Action refusee par l'application (HTTP 403): Ce compte ne vous appartient pas");

        PaymentTools tools = new PaymentTools(gatewayClient);
        String result = tools.createPayment("token-invalide", 99L, 2L, new BigDecimal("10.00"));

        assertThat(result).contains("refusee").contains("403");
    }
}
