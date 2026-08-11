package com.dxc.banking.mcpserver;

import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

@Service
public class PaymentTools {

    private final GatewayClient gatewayClient;

    public PaymentTools(GatewayClient gatewayClient) {
        this.gatewayClient = gatewayClient;
    }

    @McpTool(description = "Cree un virement d'un compte vers un beneficiaire existant. Refuse si le compte source n'appartient pas a l'utilisateur du token ou si le beneficiaire est introuvable.")
    public String createPayment(
            @McpToolParam(description = "Token JWT de l'utilisateur au nom duquel l'action est executee", required = true) String bearerToken,
            @McpToolParam(description = "Identifiant du compte source", required = true) Long fromAccountId,
            @McpToolParam(description = "Identifiant du beneficiaire enregistre", required = true) Long beneficiaryId,
            @McpToolParam(description = "Montant du virement", required = true) BigDecimal amount) {
        return gatewayClient.post("/payments", bearerToken,
                new PaymentRequestBody(fromAccountId, beneficiaryId, amount));
    }

    @McpTool(description = "Consulte un virement par son identifiant. Refuse si aucun des deux comptes du virement n'appartient a l'utilisateur du token.")
    public String getPayment(
            @McpToolParam(description = "Token JWT de l'utilisateur au nom duquel l'action est executee", required = true) String bearerToken,
            @McpToolParam(description = "Identifiant du virement", required = true) Long paymentId) {
        return gatewayClient.get("/payments/" + paymentId, bearerToken);
    }

    private record PaymentRequestBody(Long fromAccountId, Long beneficiaryId, BigDecimal amount) {
    }
}
