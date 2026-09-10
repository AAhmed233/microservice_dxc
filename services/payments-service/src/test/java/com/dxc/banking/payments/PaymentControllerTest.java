package com.dxc.banking.payments;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class PaymentControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private BeneficiaryRepository beneficiaryRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @MockitoBean
    private PaymentEventPublisher paymentEventPublisher;

    @MockitoBean
    private AccountsClient accountsClient;

    // Authentification realiste pour un endpoint OAuth2 resource-server : contrairement a
    // @WithMockUser (qui injecte un principal UserDetails, pas un Jwt), ceci fournit un vrai
    // objet Jwt a @AuthenticationPrincipal Jwt jwt, comme le ferait le filtre de securite reel.
    private static RequestPostProcessor jwtUser(String username) {
        return SecurityMockMvcRequestPostProcessors.jwt()
                .jwt(j -> j.subject(username))
                .authorities(new SimpleGrantedAuthority("ROLE_USER"));
    }

    @Test
    @DisplayName("virement vers un beneficiaire existant : cree le paiement, publie l'evenement, consultable ensuite")
    void createsAndFetchesAPaymentAndPublishesEvent() throws Exception {
        when(accountsClient.isAccessible(eq(1L), anyString())).thenReturn(true);
        doNothing().when(paymentEventPublisher).publishPaymentCreated(any());

        Beneficiary beneficiary = beneficiaryRepository.save(
                new Beneficiary("malak.drissi", "Test Beneficiary", "FR7630001007941000000000199", 2L));

        String payload = """
                {"fromAccountId":1,"beneficiaryId":%d,"amount":250.00}
                """.formatted(beneficiary.getId());

        String responseBody = mockMvc.perform(post("/payments").with(jwtUser("malak.drissi"))
                        .contentType(APPLICATION_JSON).content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("SENT"))
                .andExpect(jsonPath("$.fromAccountId").value(1))
                .andExpect(jsonPath("$.toAccountId").value(2))
                .andReturn().getResponse().getContentAsString();

        verify(paymentEventPublisher).publishPaymentCreated(any());

        long paymentId = objectMapper.readTree(responseBody).get("id").asLong();

        mockMvc.perform(get("/payments/" + paymentId).with(jwtUser("malak.drissi")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fromAccountId").value(1))
                .andExpect(jsonPath("$.toAccountId").value(2));
    }

    @Test
    @DisplayName("beneficiaire introuvable (ou appartenant a un autre utilisateur) -> 400, aucun evenement publie")
    void createPaymentUnknownBeneficiaryRejected() throws Exception {
        when(accountsClient.isAccessible(eq(1L), anyString())).thenReturn(true);

        String payload = """
                {"fromAccountId":1,"beneficiaryId":999999,"amount":50.00}
                """;

        mockMvc.perform(post("/payments").with(jwtUser("malak.drissi"))
                        .contentType(APPLICATION_JSON).content(payload))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(paymentEventPublisher);
    }

    @Test
    void rejectsRequestsWithoutAuthentication() throws Exception {
        mockMvc.perform(get("/payments/1"))
                .andExpect(status().isUnauthorized());
    }

    // ==================== POST /payments/own-transfer ====================

    @Test
    @DisplayName("own-transfer valide : deux comptes accessibles, montant positif -> 201 SENT")
    void ownTransferValid() throws Exception {
        when(accountsClient.isAccessible(eq(10L), anyString())).thenReturn(true);
        when(accountsClient.isAccessible(eq(20L), anyString())).thenReturn(true);
        doNothing().when(paymentEventPublisher).publishPaymentCreated(any());

        String payload = """
                {"fromAccountId":10,"toAccountId":20,"amount":500.00}
                """;

        mockMvc.perform(post("/payments/own-transfer").with(jwtUser("malak.drissi"))
                        .contentType(APPLICATION_JSON).content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("SENT"))
                .andExpect(jsonPath("$.fromAccountId").value(10))
                .andExpect(jsonPath("$.toAccountId").value(20));

        verify(paymentEventPublisher).publishPaymentCreated(any());
    }

    @Test
    @DisplayName("montant negatif -> 400, aucun evenement publie")
    void ownTransferNegativeAmountRejected() throws Exception {
        String payload = """
                {"fromAccountId":10,"toAccountId":20,"amount":-50.00}
                """;

        mockMvc.perform(post("/payments/own-transfer").with(jwtUser("malak.drissi"))
                        .contentType(APPLICATION_JSON).content(payload))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(paymentEventPublisher);
    }

    @Test
    @DisplayName("compte source inexistant -> 403 (memes reponse qu'un compte d'autrui : pas d'enumeration)")
    void ownTransferNonexistentAccountRejected() throws Exception {
        when(accountsClient.isAccessible(eq(999L), anyString())).thenReturn(false);

        String payload = """
                {"fromAccountId":999,"toAccountId":20,"amount":100.00}
                """;

        mockMvc.perform(post("/payments/own-transfer").with(jwtUser("malak.drissi"))
                        .contentType(APPLICATION_JSON).content(payload))
                .andExpect(status().isForbidden());

        verifyNoInteractions(paymentEventPublisher);
    }

    @Test
    @DisplayName("compte destination appartenant a un autre utilisateur -> 403")
    void ownTransferToAnotherUsersAccountRejected() throws Exception {
        when(accountsClient.isAccessible(eq(10L), anyString())).thenReturn(true);
        when(accountsClient.isAccessible(eq(77L), anyString())).thenReturn(false);

        String payload = """
                {"fromAccountId":10,"toAccountId":77,"amount":100.00}
                """;

        mockMvc.perform(post("/payments/own-transfer").with(jwtUser("malak.drissi"))
                        .contentType(APPLICATION_JSON).content(payload))
                .andExpect(status().isForbidden());

        verifyNoInteractions(paymentEventPublisher);
    }

    @Test
    @DisplayName("montant superieur a la limite autorisee (payments.transfer.max-amount) -> 400")
    void ownTransferOverMaxAmountRejected() throws Exception {
        when(accountsClient.isAccessible(eq(10L), anyString())).thenReturn(true);
        when(accountsClient.isAccessible(eq(20L), anyString())).thenReturn(true);

        String payload = """
                {"fromAccountId":10,"toAccountId":20,"amount":999999999.00}
                """;

        mockMvc.perform(post("/payments/own-transfer").with(jwtUser("malak.drissi"))
                        .contentType(APPLICATION_JSON).content(payload))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(paymentEventPublisher);
    }

    @Test
    @DisplayName("compte source == compte destination -> 400")
    void ownTransferSameAccountRejected() throws Exception {
        String payload = """
                {"fromAccountId":10,"toAccountId":10,"amount":100.00}
                """;

        mockMvc.perform(post("/payments/own-transfer").with(jwtUser("malak.drissi"))
                        .contentType(APPLICATION_JSON).content(payload))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(paymentEventPublisher);
    }
}
