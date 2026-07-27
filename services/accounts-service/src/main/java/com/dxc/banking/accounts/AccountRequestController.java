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
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/account-requests")
public class AccountRequestController {

    private final AccountRequestRepository accountRequestRepository;
    private final AccountRepository accountRepository;
    private final IbanGenerator ibanGenerator;

    public AccountRequestController(AccountRequestRepository accountRequestRepository,
                                     AccountRepository accountRepository,
                                     IbanGenerator ibanGenerator) {
        this.accountRequestRepository = accountRequestRepository;
        this.accountRepository = accountRepository;
        this.ibanGenerator = ibanGenerator;
    }

    @PostMapping
    public ResponseEntity<AccountRequest> create(@RequestBody(required = false) AccountOpeningRequestBody body,
                                                  @AuthenticationPrincipal Jwt jwt) {
        BigDecimal initialDeposit = (body != null && body.initialDeposit() != null) ? body.initialDeposit() : BigDecimal.ZERO;
        AccountRequest request = accountRequestRepository.save(new AccountRequest(jwt.getSubject(), initialDeposit));
        return ResponseEntity.created(URI.create("/account-requests/" + request.getId())).body(request);
    }

    @GetMapping("/mine")
    public List<AccountRequest> mine(@AuthenticationPrincipal Jwt jwt) {
        return accountRequestRepository.findAllByUsernameOrderByIdDesc(jwt.getSubject());
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<AccountRequest> listAll() {
        return accountRequestRepository.findAllByOrderByIdDesc();
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<AccountRequest> approve(@PathVariable Long id) {
        return accountRequestRepository.findById(id)
                .filter(r -> r.getStatus() == AccountRequest.Status.PENDING)
                .map(request -> {
                    Account account = accountRepository.save(
                            new Account(ibanGenerator.generate(), request.getInitialDeposit(), request.getUsername()));
                    request.approve(account.getId());
                    return ResponseEntity.ok(accountRequestRepository.save(request));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<AccountRequest> reject(@PathVariable Long id) {
        return accountRequestRepository.findById(id)
                .filter(r -> r.getStatus() == AccountRequest.Status.PENDING)
                .map(request -> {
                    request.reject();
                    return ResponseEntity.ok(accountRequestRepository.save(request));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
