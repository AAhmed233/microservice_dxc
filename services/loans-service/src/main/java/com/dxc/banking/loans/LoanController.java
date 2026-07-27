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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/loans")
public class LoanController {

    private final LoanRepository loanRepository;
    private final AccountsClient accountsClient;

    public LoanController(LoanRepository loanRepository, AccountsClient accountsClient) {
        this.loanRepository = loanRepository;
        this.accountsClient = accountsClient;
    }

    @GetMapping
    public ResponseEntity<List<Loan>> listLoans(@RequestParam(required = false) Long accountId,
                                                  @AuthenticationPrincipal Jwt jwt) {
        boolean admin = Roles.isAdmin(jwt);

        if (accountId != null) {
            if (!admin && !accountsClient.isAccessible(accountId, jwt.getTokenValue())) {
                return ResponseEntity.status(403).build();
            }
            return ResponseEntity.ok(loanRepository.findAllByAccountIdOrderByIdDesc(accountId));
        }

        if (admin) {
            return ResponseEntity.ok(loanRepository.findAllByOrderByIdDesc());
        }

        List<Long> myAccountIds = accountsClient.myAccountIds(jwt.getTokenValue());
        if (myAccountIds.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }
        return ResponseEntity.ok(loanRepository.findAllByAccountIdInOrderByIdDesc(myAccountIds));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Loan> createLoan(@Valid @RequestBody LoanRequest request) {
        BigDecimal monthlyPayment = LoanCalculator.monthlyPayment(
                request.principal(), request.annualInterestRate(), request.termMonths());

        Loan loan = new Loan(request.accountId(), request.principal(), request.annualInterestRate(),
                request.termMonths(), monthlyPayment);
        loan = loanRepository.save(loan);

        return ResponseEntity.created(URI.create("/loans/" + loan.getId())).body(loan);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Loan> getLoan(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return loanRepository.findById(id)
                .filter(l -> Roles.isAdmin(jwt) || accountsClient.isAccessible(l.getAccountId(), jwt.getTokenValue()))
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
