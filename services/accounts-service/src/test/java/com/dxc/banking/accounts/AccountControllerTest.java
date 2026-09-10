package com.dxc.banking.accounts;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.util.Arrays;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.http.MediaType.APPLICATION_JSON;

@SpringBootTest
@AutoConfigureMockMvc
class AccountControllerTest {

    @Autowired
    private MockMvc mockMvc;

    // @WithMockUser injecte un principal UserDetails, pas un Jwt : tout endpoint
    // utilisant @AuthenticationPrincipal Jwt jwt (comme getAccount) recevrait
    // silencieusement null et leverait une NullPointerException. Ceci fournit un
    // vrai objet Jwt, comme le ferait le filtre de securite reel en production.
    // Roles.isAdmin(jwt) lit la claim "roles" DU TOKEN, distincte des
    // GrantedAuthority Spring Security : il faut peupler les deux, sinon
    // @PreAuthorize("hasRole(...)") passe mais Roles.isAdmin(jwt) renvoie false.
    private static RequestPostProcessor jwtUser(String username, String... roles) {
        List<String> roleClaims = Arrays.stream(roles).map(r -> "ROLE_" + r).toList();
        var jwt = SecurityMockMvcRequestPostProcessors.jwt()
                .jwt(j -> j.subject(username).claim("roles", roleClaims));
        for (String role : roles) {
            jwt = jwt.authorities(new SimpleGrantedAuthority("ROLE_" + role));
        }
        return jwt;
    }

    @Test
    void createsAndFetchesAnAccount() throws Exception {
        String payload = """
                {"iban":"FR7630006000011234567890189","balance":1000.00}
                """;

        mockMvc.perform(post("/accounts").with(jwtUser("admin", "ADMIN")).contentType(APPLICATION_JSON).content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.iban").value("FR7630006000011234567890189"));

        mockMvc.perform(get("/accounts/1").with(jwtUser("admin", "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.iban").value("FR7630006000011234567890189"));
    }

    @Test
    void returnsNotFoundForUnknownAccount() throws Exception {
        mockMvc.perform(get("/accounts/999999").with(jwtUser("admin", "ADMIN")))
                .andExpect(status().isNotFound());
    }

    @Test
    void rejectsRequestsWithoutAuthentication() throws Exception {
        mockMvc.perform(get("/accounts/1"))
                .andExpect(status().isUnauthorized());
    }
}
