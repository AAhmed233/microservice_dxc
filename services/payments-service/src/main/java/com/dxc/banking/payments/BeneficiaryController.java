package com.dxc.banking.payments;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/beneficiaries")
public class BeneficiaryController {

    private final BeneficiaryRepository beneficiaryRepository;
    private final AccountsClient accountsClient;

    public BeneficiaryController(BeneficiaryRepository beneficiaryRepository, AccountsClient accountsClient) {
        this.beneficiaryRepository = beneficiaryRepository;
        this.accountsClient = accountsClient;
    }

    @GetMapping
    public List<Beneficiary> list(@AuthenticationPrincipal Jwt jwt) {
        return beneficiaryRepository.findAllByOwnerUsernameOrderByIdDesc(jwt.getSubject());
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody BeneficiaryRequest request, @AuthenticationPrincipal Jwt jwt) {
        return accountsClient.lookupByIban(request.iban(), jwt.getTokenValue())
                .<ResponseEntity<?>>map(account -> {
                    Beneficiary beneficiary = beneficiaryRepository.save(
                            new Beneficiary(jwt.getSubject(), request.label(), account.iban(), account.id()));
                    return ResponseEntity.created(URI.create("/beneficiaries/" + beneficiary.getId())).body(beneficiary);
                })
                .orElseGet(() -> ResponseEntity.badRequest().body("IBAN inconnu dans notre banque"));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return beneficiaryRepository.findByIdAndOwnerUsername(id, jwt.getSubject())
                .map(beneficiary -> {
                    beneficiaryRepository.delete(beneficiary);
                    return ResponseEntity.noContent().<Void>build();
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
