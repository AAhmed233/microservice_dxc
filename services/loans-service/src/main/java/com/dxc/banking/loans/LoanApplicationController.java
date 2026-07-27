package com.dxc.banking.loans;

import jakarta.validation.Valid;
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
@RequestMapping("/loan-requests")
public class LoanApplicationController {

    private final LoanApplicationRepository loanApplicationRepository;
    private final LoanRepository loanRepository;
    private final AccountsClient accountsClient;

    public LoanApplicationController(LoanApplicationRepository loanApplicationRepository, LoanRepository loanRepository,
                                      AccountsClient accountsClient) {
        this.loanApplicationRepository = loanApplicationRepository;
        this.loanRepository = loanRepository;
        this.accountsClient = accountsClient;
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody LoanApplicationRequest request, @AuthenticationPrincipal Jwt jwt) {
        if (!Roles.isAdmin(jwt) && !accountsClient.isAccessible(request.accountId(), jwt.getTokenValue())) {
            return ResponseEntity.status(403).body("Ce compte ne vous appartient pas");
        }
        LoanApplication application = loanApplicationRepository.save(
                new LoanApplication(jwt.getSubject(), request.accountId(), request.principal(), request.termMonths()));
        return ResponseEntity.created(URI.create("/loan-requests/" + application.getId())).body(application);
    }

    @GetMapping("/mine")
    public List<LoanApplication> mine(@AuthenticationPrincipal Jwt jwt) {
        return loanApplicationRepository.findAllByOwnerUsernameOrderByIdDesc(jwt.getSubject());
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<LoanApplication> listAll() {
        return loanApplicationRepository.findAllByOrderByIdDesc();
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> approve(@PathVariable Long id, @Valid @RequestBody ApproveLoanRequest request) {
        return loanApplicationRepository.findById(id)
                .filter(a -> a.getStatus() == LoanApplication.Status.PENDING)
                .<ResponseEntity<?>>map(application -> {
                    BigDecimal monthlyPayment = LoanCalculator.monthlyPayment(
                            application.getPrincipal(), request.annualInterestRate(), application.getTermMonths());
                    Loan loan = loanRepository.save(new Loan(application.getAccountId(), application.getPrincipal(),
                            request.annualInterestRate(), application.getTermMonths(), monthlyPayment));
                    application.approve(loan.getId());
                    return ResponseEntity.ok(loanApplicationRepository.save(application));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<LoanApplication> reject(@PathVariable Long id) {
        return loanApplicationRepository.findById(id)
                .filter(a -> a.getStatus() == LoanApplication.Status.PENDING)
                .map(application -> {
                    application.reject();
                    return ResponseEntity.ok(loanApplicationRepository.save(application));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
