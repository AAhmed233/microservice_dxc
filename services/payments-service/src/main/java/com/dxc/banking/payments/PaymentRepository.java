package com.dxc.banking.payments;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findAllByOrderByIdDesc();
    List<Payment> findAllByFromAccountIdOrToAccountIdOrderByIdDesc(Long fromAccountId, Long toAccountId);
    List<Payment> findAllByFromAccountIdInOrToAccountIdInOrderByIdDesc(List<Long> fromAccountIds, List<Long> toAccountIds);
}
