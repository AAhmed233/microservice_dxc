package com.dxc.banking.accounts;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/accounts")
public class AccountController {

    private final AccountRepository accountRepository;

    public AccountController(AccountRepository accountRepository) {
        this.accountRepository = accountRepository;
    }

    @GetMapping
    public List<Account> listAccounts(@AuthenticationPrincipal Jwt jwt) {
        if (Roles.isAdmin(jwt)) {
            return accountRepository.findAllByOrderByIdDesc();
        }
        return accountRepository.findAllByOwnerUsernameOrderByIdDesc(jwt.getSubject());
    }

    @GetMapping("/by-iban")
    public ResponseEntity<AccountLookup> lookupByIban(@RequestParam String iban) {
        return accountRepository.findByIban(iban)
                .map(a -> new AccountLookup(a.getId(), a.getIban(), a.getOwnerUsername()))
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Account> getAccount(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return accountRepository.findById(id)
                .filter(a -> Roles.isAdmin(jwt) || jwt.getSubject().equals(a.getOwnerUsername()))
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Account> createAccount(@RequestBody Account account) {
        Account saved = accountRepository.save(account);
        return ResponseEntity.created(URI.create("/accounts/" + saved.getId())).body(saved);
    }
}
