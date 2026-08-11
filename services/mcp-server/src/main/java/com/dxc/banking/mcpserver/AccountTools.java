package com.dxc.banking.mcpserver;

import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Service;

@Service
public class AccountTools {

    private final GatewayClient gatewayClient;

    public AccountTools(GatewayClient gatewayClient) {
        this.gatewayClient = gatewayClient;
    }

    @McpTool(description = "Consulte un compte bancaire par son identifiant. Refuse si le compte n'appartient pas a l'utilisateur du token.")
    public String getAccount(
            @McpToolParam(description = "Token JWT de l'utilisateur au nom duquel l'action est executee", required = true) String bearerToken,
            @McpToolParam(description = "Identifiant du compte", required = true) Long accountId) {
        return gatewayClient.get("/accounts/" + accountId, bearerToken);
    }

    @McpTool(description = "Liste les comptes appartenant a l'utilisateur du token (ou tous les comptes si administrateur).")
    public String listMyAccounts(
            @McpToolParam(description = "Token JWT de l'utilisateur au nom duquel l'action est executee", required = true) String bearerToken) {
        return gatewayClient.get("/accounts", bearerToken);
    }
}
